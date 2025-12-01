# Backend Job Scheduling API Implementation Guide

## 1. Overview

The Job Scheduling API provides a complete backend service for creating, managing, and tracking agricultural field treatment jobs in the TRIC ecosystem. This API enables the dashboard frontend to persist job schedules, coordinate multi-user workflows, and integrate with robot systems for automated field treatment execution.

The API handles the full job lifecycle from creation (when operators select passes on the map) through scheduling, execution, and completion. It stores job metadata, pass geometries as GeoJSON, and status information in a PostgreSQL database, providing a reliable foundation for production field operations.

**Integration Points:**
- **Frontend Dashboard**: Creates jobs via `POST /api/v1/jobs` when users save passes from the map interface
- **Robot Systems**: Update job status via `PATCH /api/v1/jobs/{job_id}` as robots execute passes
- **Field Management**: Provides summary statistics via `GET /api/v1/jobs/field/{field_id}/summary` for dashboard widgets

**Related Frontend Files:**
- Job type definitions: `src/types/domain/job.ts`
- Job store implementation: `src/stores/pages/dashboard/job-store.ts`
- Field API types: `src/types/api/fields.ts`

## 2. Database Schema

### 2.1 Table Definition

The `job_schedules` table stores all job information including metadata, pass geometries, and status tracking.

```sql
CREATE TABLE job_schedules (
    id SERIAL PRIMARY KEY,
    job_id VARCHAR(255) NOT NULL UNIQUE,
    field_id VARCHAR(255) NOT NULL,
    pass_count INTEGER NOT NULL CHECK (pass_count >= 1),
    row_count INTEGER NOT NULL CHECK (row_count >= 1),
    acres NUMERIC(10, 4) NOT NULL CHECK (acres >= 0),
    passes JSONB NOT NULL,
    robot_id VARCHAR(255),
    scheduled_date DATE,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'scheduled', 'in_progress', 'completed', 'failed', 'cancelled')
    ),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    notes TEXT
);
```

### 2.2 Column Descriptions

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL | Primary key, auto-incrementing integer |
| `job_id` | VARCHAR(255) | Unique job identifier in format `job-{field_id}-{uuid}` (e.g., `job-field-123-550e8400-e29b-41d4-a716-446655440000`) |
| `field_id` | VARCHAR(255) | Field identifier matching frontend `Field.id` / `FieldData.field_id` format |
| `pass_count` | INTEGER | Total number of passes in this job (must be >= 1) |
| `row_count` | INTEGER | Total number of rows across all passes (must be >= 1) |
| `acres` | NUMERIC(10, 4) | Total acreage covered by all pass polygons (must be >= 0) |
| `passes` | JSONB | GeoJSON FeatureCollection containing all pass features with Polygon/MultiPolygon/MultiLineString geometries |
| `robot_id` | VARCHAR(255) | Optional identifier for the robot assigned to execute this job |
| `scheduled_date` | DATE | Optional date when the job is scheduled to be executed |
| `status` | VARCHAR(50) | Current job status: `pending`, `scheduled`, `in_progress`, `completed`, `failed`, or `cancelled` |
| `created_at` | TIMESTAMP WITH TIME ZONE | Timestamp when the job was created (auto-set on insert) |
| `updated_at` | TIMESTAMP WITH TIME ZONE | Timestamp when the job was last updated (auto-updated on modification) |
| `created_by` | VARCHAR(255) | Optional identifier for the user/operator who created the job |
| `notes` | TEXT | Optional free-text notes for job documentation |

### 2.3 Passes JSONB Structure

The `passes` column stores a GeoJSON FeatureCollection with the following structure:

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[lon, lat], [lon, lat], ...]]
      },
      "properties": {
        "rows": ["1-1", "1-2", "2-1"],
        "connections": [[[lon, lat], [lon, lat]]],
        "pendingPoints": [
          {
            "type": "Feature",
            "geometry": {
              "type": "Point",
              "coordinates": [lon, lat]
            },
            "properties": {
              "type": "start",
              "groupId": "group-1"
            }
          }
        ]
      }
    }
  ]
}
```

**Geometry Types:**
- `Polygon`: Single-block passes with bounding box coverage area
- `MultiPolygon`: Multi-block passes with separate polygons per block
- `MultiLineString`: Legacy format for cross-block connected paths

**Properties:**
- `rows`: Array of row identifiers in format `"block_id-row_id"` (e.g., `"1-42"`, `"2-15"`)
- `connections`: Optional array of LineString coordinates for inter-block connection paths (MultiPolygon passes)
- `pendingPoints`: Optional array of Point features for unconnected polygon ends requiring manual connection

### 2.4 Indexes

Create indexes for common query patterns to optimize performance:

```sql
-- Index for filtering jobs by field
CREATE INDEX idx_job_schedules_field_id ON job_schedules(field_id);

-- Index for filtering jobs by robot
CREATE INDEX idx_job_schedules_robot_id ON job_schedules(robot_id) WHERE robot_id IS NOT NULL;

-- Index for filtering jobs by status
CREATE INDEX idx_job_schedules_status ON job_schedules(status);

-- Index for filtering jobs by scheduled date
CREATE INDEX idx_job_schedules_scheduled_date ON job_schedules(scheduled_date) WHERE scheduled_date IS NOT NULL;

-- Index for ordering by creation time (most recent first)
CREATE INDEX idx_job_schedules_created_at ON job_schedules(created_at DESC);

-- Composite index for common filter combinations
CREATE INDEX idx_job_schedules_field_status ON job_schedules(field_id, status);
```

### 2.5 Migration Script

```sql
-- Migration: Create job_schedules table
-- Version: 1.0
-- Date: 2025-01-XX

BEGIN;

CREATE TABLE job_schedules (
    id SERIAL PRIMARY KEY,
    job_id VARCHAR(255) NOT NULL UNIQUE,
    field_id VARCHAR(255) NOT NULL,
    pass_count INTEGER NOT NULL CHECK (pass_count >= 1),
    row_count INTEGER NOT NULL CHECK (row_count >= 1),
    acres NUMERIC(10, 4) NOT NULL CHECK (acres >= 0),
    passes JSONB NOT NULL,
    robot_id VARCHAR(255),
    scheduled_date DATE,
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'scheduled', 'in_progress', 'completed', 'failed', 'cancelled')
    ),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    notes TEXT
);

CREATE INDEX idx_job_schedules_field_id ON job_schedules(field_id);
CREATE INDEX idx_job_schedules_robot_id ON job_schedules(robot_id) WHERE robot_id IS NOT NULL;
CREATE INDEX idx_job_schedules_status ON job_schedules(status);
CREATE INDEX idx_job_schedules_scheduled_date ON job_schedules(scheduled_date) WHERE scheduled_date IS NOT NULL;
CREATE INDEX idx_job_schedules_created_at ON job_schedules(created_at DESC);
CREATE INDEX idx_job_schedules_field_status ON job_schedules(field_id, status);

COMMIT;
```

## 3. API Endpoints

### 3.1 POST `/api/v1/jobs` - Create Job

Creates a new job schedule from a collection of passes.

**Request Body:**
```json
{
  "field_id": "field-123",
  "pass_count": 5,
  "row_count": 42,
  "acres": 12.5,
  "passes": {
    "type": "FeatureCollection",
    "features": [
      {
        "type": "Feature",
        "geometry": {
          "type": "Polygon",
          "coordinates": [[[-122.4194, 37.7749], [-122.4194, 37.7750], [-122.4193, 37.7750], [-122.4193, 37.7749], [-122.4194, 37.7749]]]
        },
        "properties": {
          "rows": ["1-1", "1-2", "1-3"]
        }
      }
    ]
  },
  "created_by": "operator-123",
  "notes": "Initial treatment pass for Block 1"
}
```

**Response (201 Created):**
```json
{
  "id": 1,
  "job_id": "job-field-123-550e8400-e29b-41d4-a716-446655440000",
  "field_id": "field-123",
  "pass_count": 5,
  "row_count": 42,
  "acres": 12.5,
  "passes": {
    "type": "FeatureCollection",
    "features": [...]
  },
  "robot_id": null,
  "scheduled_date": null,
  "status": "pending",
  "created_at": "2025-01-15T10:30:00Z",
  "updated_at": "2025-01-15T10:30:00Z",
  "created_by": "operator-123",
  "notes": "Initial treatment pass for Block 1"
}
```

**Validation Rules:**
- `field_id`: Required, non-empty string
- `pass_count`: Required, integer >= 1
- `row_count`: Required, integer >= 1
- `acres`: Required, numeric >= 0
- `passes`: Required, valid GeoJSON FeatureCollection with at least one feature
- `created_by`: Optional string
- `notes`: Optional string

**Job ID Generation:**
The backend automatically generates `job_id` using the format: `job-{field_id}-{uuid4}`. For example, `job-field-123-550e8400-e29b-41d4-a716-446655440000`.

### 3.2 GET `/api/v1/jobs` - List Jobs

Retrieves a paginated list of jobs with optional filtering.

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `field_id` | string | No | Filter jobs by field identifier |
| `robot_id` | string | No | Filter jobs by robot identifier |
| `status` | string | No | Filter jobs by status (`pending`, `scheduled`, `in_progress`, `completed`, `failed`, `cancelled`) |
| `skip` | integer | No | Number of records to skip (default: 0) |
| `limit` | integer | No | Maximum number of records to return (default: 100, max: 1000) |

**Example Request:**
```
GET /api/v1/jobs?field_id=field-123&status=pending&skip=0&limit=50
```

**Response (200 OK):**
```json
{
  "items": [
    {
      "id": 1,
      "job_id": "job-field-123-550e8400-e29b-41d4-a716-446655440000",
      "field_id": "field-123",
      "pass_count": 5,
      "row_count": 42,
      "acres": 12.5,
      "passes": {...},
      "robot_id": null,
      "scheduled_date": null,
      "status": "pending",
      "created_at": "2025-01-15T10:30:00Z",
      "updated_at": "2025-01-15T10:30:00Z",
      "created_by": "operator-123",
      "notes": "Initial treatment pass for Block 1"
    }
  ],
  "total": 1,
  "skip": 0,
  "limit": 50
}
```

**Filtering Logic:**
- All query parameters are optional and can be combined
- Multiple filters are combined with AND logic
- Results are ordered by `created_at DESC` (most recent first)
- Pagination uses `skip` and `limit` parameters

### 3.3 GET `/api/v1/jobs/{job_id}` - Get Job

Retrieves a single job by its `job_id`.

**Path Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `job_id` | string | Yes | Unique job identifier |

**Example Request:**
```
GET /api/v1/jobs/job-field-123-550e8400-e29b-41d4-a716-446655440000
```

**Response (200 OK):**
```json
{
  "id": 1,
  "job_id": "job-field-123-550e8400-e29b-41d4-a716-446655440000",
  "field_id": "field-123",
  "pass_count": 5,
  "row_count": 42,
  "acres": 12.5,
  "passes": {...},
  "robot_id": null,
  "scheduled_date": null,
  "status": "pending",
  "created_at": "2025-01-15T10:30:00Z",
  "updated_at": "2025-01-15T10:30:00Z",
  "created_by": "operator-123",
  "notes": "Initial treatment pass for Block 1"
}
```

**Error Response (404 Not Found):**
```json
{
  "detail": "Job not found: job-field-123-550e8400-e29b-41d4-a716-446655440000"
}
```

### 3.4 PATCH `/api/v1/jobs/{job_id}` - Update Job

Partially updates a job's mutable fields. The `passes` field is immutable and cannot be updated after creation.

**Path Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `job_id` | string | Yes | Unique job identifier |

**Request Body (all fields optional):**
```json
{
  "robot_id": "robot-luna-001",
  "scheduled_date": "2025-01-20",
  "status": "scheduled",
  "notes": "Assigned to Luna robot for morning shift"
}
```

**Response (200 OK):**
```json
{
  "id": 1,
  "job_id": "job-field-123-550e8400-e29b-41d4-a716-446655440000",
  "field_id": "field-123",
  "pass_count": 5,
  "row_count": 42,
  "acres": 12.5,
  "passes": {...},
  "robot_id": "robot-luna-001",
  "scheduled_date": "2025-01-20",
  "status": "scheduled",
  "created_at": "2025-01-15T10:30:00Z",
  "updated_at": "2025-01-15T14:45:00Z",
  "created_by": "operator-123",
  "notes": "Assigned to Luna robot for morning shift"
}
```

**Immutable Fields:**
- `passes`: Cannot be modified after creation (returns 400 if attempted)
- `field_id`: Cannot be modified after creation
- `pass_count`, `row_count`, `acres`: Cannot be modified (derived from passes)

**Mutable Fields:**
- `robot_id`: Can be set or cleared (null)
- `scheduled_date`: Can be set or cleared (null)
- `status`: Can be updated following valid state transitions (see Section 12)
- `notes`: Can be updated at any time

**Error Response (400 Bad Request):**
```json
{
  "detail": "Cannot update immutable field: passes"
}
```

### 3.5 DELETE `/api/v1/jobs/{job_id}` - Delete Job

Deletes a job. Only jobs with status `pending` or `cancelled` can be deleted.

**Path Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `job_id` | string | Yes | Unique job identifier |

**Example Request:**
```
DELETE /api/v1/jobs/job-field-123-550e8400-e29b-41d4-a716-446655440000
```

**Response (204 No Content):**
Empty response body.

**Error Response (400 Bad Request):**
```json
{
  "detail": "Cannot delete job with status 'in_progress'. Only 'pending' or 'cancelled' jobs can be deleted."
}
```

**Error Response (404 Not Found):**
```json
{
  "detail": "Job not found: job-field-123-550e8400-e29b-41d4-a716-446655440000"
}
```

### 3.6 GET `/api/v1/jobs/field/{field_id}/summary` - Field Summary Statistics

Retrieves aggregate statistics for all jobs associated with a field.

**Path Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `field_id` | string | Yes | Field identifier |

**Example Request:**
```
GET /api/v1/jobs/field/field-123/summary
```

**Response (200 OK):**
```json
{
  "field_id": "field-123",
  "total_jobs": 15,
  "by_status": {
    "pending": 3,
    "scheduled": 5,
    "in_progress": 2,
    "completed": 4,
    "failed": 1,
    "cancelled": 0
  },
  "total_acres": 187.5
}
```

**Error Response (404 Not Found):**
```json
{
  "detail": "Field not found: field-123"
}
```

## 4. Pydantic Models

### 4.1 JobStatus Enum

```python
from enum import Enum

class JobStatus(str, Enum):
    """Job status enumeration."""
    PENDING = "pending"
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"
```

### 4.2 PassFeature Model

```python
from pydantic import BaseModel, Field, field_validator
from typing import List, Optional, Dict, Any
from geojson_pydantic import Feature, Polygon, MultiPolygon, MultiLineString

class PassProperties(BaseModel):
    """Properties for a single pass feature."""
    rows: List[str] = Field(
        ...,
        description="Array of row identifiers in format 'block_id-row_id'",
        min_length=1
    )
    connections: Optional[List[List[List[float]]]] = Field(
        None,
        description="Optional array of LineString coordinates for inter-block connections"
    )
    pendingPoints: Optional[List[Dict[str, Any]]] = Field(
        None,
        description="Optional array of Point features for unconnected polygon ends"
    )

class PassFeature(BaseModel):
    """Single pass feature with typed geometry and properties."""
    type: str = Field("Feature", const=True)
    geometry: Polygon | MultiPolygon | MultiLineString = Field(
        ...,
        description="Pass geometry: Polygon (single-block), MultiPolygon (multi-block), or MultiLineString (legacy)"
    )
    properties: PassProperties = Field(..., description="Pass properties including row references")

    @field_validator("type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        if v != "Feature":
            raise ValueError("type must be 'Feature'")
        return v
```

### 4.3 PassesCollection Model

```python
from pydantic import BaseModel, Field, field_validator
from typing import List

class PassesCollection(BaseModel):
    """GeoJSON FeatureCollection containing pass features."""
    type: str = Field("FeatureCollection", const=True)
    features: List[PassFeature] = Field(
        ...,
        description="Array of pass features",
        min_length=1
    )

    @field_validator("type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        if v != "FeatureCollection":
            raise ValueError("type must be 'FeatureCollection'")
        return v
```

### 4.4 CreateJobRequest Model

```python
from pydantic import BaseModel, Field, field_validator
from typing import Optional
from datetime import date

class CreateJobRequest(BaseModel):
    """Request model for creating a new job."""
    field_id: str = Field(..., description="Field identifier", min_length=1)
    pass_count: int = Field(..., description="Total number of passes", ge=1)
    row_count: int = Field(..., description="Total number of rows", ge=1)
    acres: float = Field(..., description="Total acreage covered", ge=0)
    passes: PassesCollection = Field(..., description="GeoJSON FeatureCollection of passes")
    created_by: Optional[str] = Field(None, description="User/operator identifier")
    notes: Optional[str] = Field(None, description="Optional job notes")

    @field_validator("passes")
    @classmethod
    def validate_pass_count_matches(cls, v: PassesCollection, info) -> PassesCollection:
        """Validate that pass_count matches the number of features."""
        if hasattr(info, "data") and "pass_count" in info.data:
            expected_count = info.data["pass_count"]
            actual_count = len(v.features)
            if actual_count != expected_count:
                raise ValueError(
                    f"pass_count ({expected_count}) does not match number of features ({actual_count})"
                )
        return v
```

### 4.5 UpdateJobRequest Model

```python
from pydantic import BaseModel, Field
from typing import Optional
from datetime import date

class UpdateJobRequest(BaseModel):
    """Request model for updating a job (all fields optional)."""
    robot_id: Optional[str] = Field(None, description="Robot identifier")
    scheduled_date: Optional[date] = Field(None, description="Scheduled execution date")
    status: Optional[JobStatus] = Field(None, description="Job status")
    notes: Optional[str] = Field(None, description="Job notes")
```

### 4.6 JobResponse Model

```python
from pydantic import BaseModel, Field
from typing import Optional
from datetime import date, datetime

class JobResponse(BaseModel):
    """Response model for job data."""
    id: int = Field(..., description="Database primary key")
    job_id: str = Field(..., description="Unique job identifier")
    field_id: str = Field(..., description="Field identifier")
    pass_count: int = Field(..., description="Total number of passes")
    row_count: int = Field(..., description="Total number of rows")
    acres: float = Field(..., description="Total acreage covered")
    passes: PassesCollection = Field(..., description="GeoJSON FeatureCollection of passes")
    robot_id: Optional[str] = Field(None, description="Robot identifier")
    scheduled_date: Optional[date] = Field(None, description="Scheduled execution date")
    status: JobStatus = Field(..., description="Job status")
    created_at: datetime = Field(..., description="Creation timestamp")
    updated_at: datetime = Field(..., description="Last update timestamp")
    created_by: Optional[str] = Field(None, description="User/operator identifier")
    notes: Optional[str] = Field(None, description="Job notes")

    class Config:
        from_attributes = True
```

### 4.7 FieldSummary Model

```python
from pydantic import BaseModel, Field
from typing import Dict

class FieldSummary(BaseModel):
    """Summary statistics for jobs in a field."""
    field_id: str = Field(..., description="Field identifier")
    total_jobs: int = Field(..., description="Total number of jobs", ge=0)
    by_status: Dict[str, int] = Field(
        ...,
        description="Job count grouped by status",
        example={
            "pending": 3,
            "scheduled": 5,
            "in_progress": 2,
            "completed": 4,
            "failed": 1,
            "cancelled": 0
        }
    )
    total_acres: float = Field(..., description="Total acreage across all jobs", ge=0)
```

## 5. SQLAlchemy Model

```python
from sqlalchemy import Column, Integer, String, Numeric, Date, DateTime, Text, CheckConstraint, Index
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from datetime import datetime, date
from typing import Optional

class Base(DeclarativeBase):
    pass

class JobSchedule(Base):
    """SQLAlchemy ORM model for job_schedules table."""
    __tablename__ = "job_schedules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    job_id: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    field_id: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    pass_count: Mapped[int] = mapped_column(Integer, nullable=False)
    row_count: Mapped[int] = mapped_column(Integer, nullable=False)
    acres: Mapped[float] = mapped_column(Numeric(10, 4), nullable=False)
    passes: Mapped[dict] = mapped_column(JSONB, nullable=False)
    robot_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    scheduled_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True, index=True)
    status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="pending",
        index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=datetime.utcnow,
        index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )
    created_by: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    __table_args__ = (
        CheckConstraint("pass_count >= 1", name="check_pass_count_positive"),
        CheckConstraint("row_count >= 1", name="check_row_count_positive"),
        CheckConstraint("acres >= 0", name="check_acres_non_negative"),
        CheckConstraint(
            "status IN ('pending', 'scheduled', 'in_progress', 'completed', 'failed', 'cancelled')",
            name="check_status_valid"
        ),
        Index("idx_job_schedules_field_id", "field_id"),
        Index("idx_job_schedules_robot_id", "robot_id"),
        Index("idx_job_schedules_status", "status"),
        Index("idx_job_schedules_scheduled_date", "scheduled_date"),
        Index("idx_job_schedules_created_at", "created_at"),
        Index("idx_job_schedules_field_status", "field_id", "status"),
    )

    # Future relationship hints (when foreign keys are added):
    # field: Mapped["FieldInfo"] = relationship("FieldInfo", back_populates="jobs")
    # robot: Mapped["RobotInfo"] = relationship("RobotInfo", back_populates="jobs")
```

## 6. FastAPI Router Implementation

```python
from fastapi import APIRouter, Depends, HTTPException, Query, Path
from sqlalchemy.orm import Session
from sqlalchemy import select, and_, func, desc
from typing import List, Optional
from uuid import uuid4
from datetime import datetime

from app.database import get_db
from app.models.job_schedule import JobSchedule
from app.schemas.job import (
    CreateJobRequest,
    UpdateJobRequest,
    JobResponse,
    FieldSummary,
    JobStatus
)

router = APIRouter(prefix="/api/v1/jobs", tags=["jobs"])


def generate_job_id(field_id: str) -> str:
    """Generate unique job ID in format: job-{field_id}-{uuid}."""
    return f"job-{field_id}-{uuid4().hex}"


@router.post("", response_model=JobResponse, status_code=201)
def create_job(
    request: CreateJobRequest,
    db: Session = Depends(get_db)
) -> JobResponse:
    """Create a new job schedule."""
    # Generate unique job_id
    job_id = generate_job_id(request.field_id)
    
    # Create database record
    job = JobSchedule(
        job_id=job_id,
        field_id=request.field_id,
        pass_count=request.pass_count,
        row_count=request.row_count,
        acres=request.acres,
        passes=request.passes.model_dump(),
        robot_id=None,
        scheduled_date=None,
        status=JobStatus.PENDING,
        created_by=request.created_by,
        notes=request.notes,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )
    
    db.add(job)
    db.commit()
    db.refresh(job)
    
    return JobResponse.model_validate(job)


@router.get("", response_model=dict)
def list_jobs(
    field_id: Optional[str] = Query(None, description="Filter by field identifier"),
    robot_id: Optional[str] = Query(None, description="Filter by robot identifier"),
    status: Optional[JobStatus] = Query(None, description="Filter by status"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(100, ge=1, le=1000, description="Maximum number of records to return"),
    db: Session = Depends(get_db)
) -> dict:
    """List jobs with optional filtering and pagination."""
    # Build query with filters
    query = select(JobSchedule)
    conditions = []
    
    if field_id:
        conditions.append(JobSchedule.field_id == field_id)
    if robot_id:
        conditions.append(JobSchedule.robot_id == robot_id)
    if status:
        conditions.append(JobSchedule.status == status.value)
    
    if conditions:
        query = query.where(and_(*conditions))
    
    # Get total count
    count_query = select(func.count()).select_from(JobSchedule)
    if conditions:
        count_query = count_query.where(and_(*conditions))
    total = db.scalar(count_query)
    
    # Apply ordering and pagination
    query = query.order_by(desc(JobSchedule.created_at)).offset(skip).limit(limit)
    
    # Execute query
    jobs = db.scalars(query).all()
    
    return {
        "items": [JobResponse.model_validate(job) for job in jobs],
        "total": total,
        "skip": skip,
        "limit": limit
    }


@router.get("/{job_id}", response_model=JobResponse)
def get_job(
    job_id: str = Path(..., description="Unique job identifier"),
    db: Session = Depends(get_db)
) -> JobResponse:
    """Get a single job by job_id."""
    job = db.scalar(select(JobSchedule).where(JobSchedule.job_id == job_id))
    
    if not job:
        raise HTTPException(
            status_code=404,
            detail=f"Job not found: {job_id}"
        )
    
    return JobResponse.model_validate(job)


@router.patch("/{job_id}", response_model=JobResponse)
def update_job(
    job_id: str = Path(..., description="Unique job identifier"),
    request: UpdateJobRequest = ...,
    db: Session = Depends(get_db)
) -> JobResponse:
    """Update a job's mutable fields."""
    job = db.scalar(select(JobSchedule).where(JobSchedule.job_id == job_id))
    
    if not job:
        raise HTTPException(
            status_code=404,
            detail=f"Job not found: {job_id}"
        )
    
    # Validate status transition if status is being updated
    if request.status and request.status != job.status:
        if not is_valid_status_transition(job.status, request.status.value):
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status transition: {job.status} -> {request.status.value}"
            )
    
    # Update mutable fields
    update_data = request.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(job, field, value)
    
    job.updated_at = datetime.utcnow()
    
    db.commit()
    db.refresh(job)
    
    return JobResponse.model_validate(job)


@router.delete("/{job_id}", status_code=204)
def delete_job(
    job_id: str = Path(..., description="Unique job identifier"),
    db: Session = Depends(get_db)
):
    """Delete a job. Only pending or cancelled jobs can be deleted."""
    job = db.scalar(select(JobSchedule).where(JobSchedule.job_id == job_id))
    
    if not job:
        raise HTTPException(
            status_code=404,
            detail=f"Job not found: {job_id}"
        )
    
    if job.status not in (JobStatus.PENDING, JobStatus.CANCELLED):
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete job with status '{job.status}'. Only 'pending' or 'cancelled' jobs can be deleted."
        )
    
    db.delete(job)
    db.commit()


@router.get("/field/{field_id}/summary", response_model=FieldSummary)
def get_field_summary(
    field_id: str = Path(..., description="Field identifier"),
    db: Session = Depends(get_db)
) -> FieldSummary:
    """Get aggregate statistics for jobs in a field."""
    # Verify field exists (if you have a field_info table)
    # field = db.scalar(select(FieldInfo).where(FieldInfo.field_id == field_id))
    # if not field:
    #     raise HTTPException(status_code=404, detail=f"Field not found: {field_id}")
    
    # Get total jobs count
    total_query = select(func.count()).select_from(JobSchedule).where(
        JobSchedule.field_id == field_id
    )
    total_jobs = db.scalar(total_query) or 0
    
    # Get jobs grouped by status
    status_query = select(
        JobSchedule.status,
        func.count().label("count")
    ).where(
        JobSchedule.field_id == field_id
    ).group_by(JobSchedule.status)
    
    status_counts = {row.status: row.count for row in db.execute(status_query)}
    by_status = {
        "pending": status_counts.get(JobStatus.PENDING, 0),
        "scheduled": status_counts.get(JobStatus.SCHEDULED, 0),
        "in_progress": status_counts.get(JobStatus.IN_PROGRESS, 0),
        "completed": status_counts.get(JobStatus.COMPLETED, 0),
        "failed": status_counts.get(JobStatus.FAILED, 0),
        "cancelled": status_counts.get(JobStatus.CANCELLED, 0)
    }
    
    # Get total acres
    acres_query = select(func.sum(JobSchedule.acres)).where(
        JobSchedule.field_id == field_id
    )
    total_acres = float(db.scalar(acres_query) or 0)
    
    return FieldSummary(
        field_id=field_id,
        total_jobs=total_jobs,
        by_status=by_status,
        total_acres=total_acres
    )


def is_valid_status_transition(current: str, new: str) -> bool:
    """Validate job status transition."""
    valid_transitions = {
        "pending": ["scheduled", "cancelled"],
        "scheduled": ["in_progress", "cancelled"],
        "in_progress": ["completed", "failed"],
        "completed": [],  # Terminal state
        "failed": ["pending", "scheduled"],  # Allow retry
        "cancelled": []  # Terminal state
    }
    return new in valid_transitions.get(current, [])
```

## 7. Integration with main.py

Register the router in your FastAPI application:

```python
from fastapi import FastAPI
from app.routers import jobs

app = FastAPI(
    title="TRIC Backend API",
    version="1.0.0",
    description="TRIC agricultural field management API"
)

# Register routers
app.include_router(jobs.router)
```

The router is already configured with prefix `/api/v1/jobs` and tag `jobs`, so it will be available at:
- `POST /api/v1/jobs`
- `GET /api/v1/jobs`
- `GET /api/v1/jobs/{job_id}`
- `PATCH /api/v1/jobs/{job_id}`
- `DELETE /api/v1/jobs/{job_id}`
- `GET /api/v1/jobs/field/{field_id}/summary`

## 8. Frontend Integration

### 8.1 Job Creation Flow

When a user creates passes on the dashboard and clicks "Save Job", the frontend should:

1. **Validate job data** using the `Job` type from `src/types/domain/job.ts`
2. **Transform to API format**:
   ```typescript
   const createJobRequest = {
     field_id: job.metadata.field_id,
     pass_count: job.metadata.pass_count,
     row_count: job.metadata.row_count,
     acres: job.metadata.acres,
     passes: job.passes, // Already in FeatureCollection format
     created_by: currentUser?.id,
     notes: undefined // Optional
   }
   ```
3. **POST to API**:
   ```typescript
   const response = await fetch(`${API_URL}/api/v1/jobs`, {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify(createJobRequest)
   })
   const jobResponse: JobResponse = await response.json()
   ```
4. **Reset store** after successful creation (call `job-store.resetJob()`)

**Reference:** `src/stores/pages/dashboard/job-store.ts` - `saveJob()` method (lines 314-372)

### 8.2 Job Listing and Filtering

The dashboard can display a list of jobs for the current field:

```typescript
// Fetch jobs for current field
const response = await fetch(
  `${API_URL}/api/v1/jobs?field_id=${fieldId}&status=pending&limit=50`
)
const { items, total } = await response.json()
```

**Use Cases:**
- Display pending jobs in a sidebar widget
- Filter by status (pending, scheduled, in_progress, completed)
- Show job metadata (pass_count, row_count, acres, scheduled_date)

### 8.3 Status Updates

Robots or systems can update job status as execution progresses:

```typescript
// Update job status when robot starts
await fetch(`${API_URL}/api/v1/jobs/${jobId}`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    status: 'in_progress',
    robot_id: 'robot-luna-001'
  })
})

// Update when job completes
await fetch(`${API_URL}/api/v1/jobs/${jobId}`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    status: 'completed'
  })
})
```

### 8.4 Field Summary Statistics

Dashboard widgets can display aggregate statistics:

```typescript
// Fetch field summary
const response = await fetch(
  `${API_URL}/api/v1/jobs/field/${fieldId}/summary`
)
const summary: FieldSummary = await response.json()
// summary.total_jobs, summary.by_status, summary.total_acres
```

**Use Cases:**
- Display total jobs count in field info widget
- Show status breakdown (pending: 3, scheduled: 5, etc.)
- Calculate total acreage treated across all jobs

## 9. Data Structure Alignment

### 9.1 Frontend Job Type → Backend Request/Response

| Frontend (`src/types/domain/job.ts`) | Backend (`CreateJobRequest`/`JobResponse`) |
|--------------------------------------|--------------------------------------------|
| `Job.metadata.field_id` | `field_id` |
| `Job.metadata.pass_count` | `pass_count` |
| `Job.metadata.row_count` | `row_count` |
| `Job.metadata.acres` | `acres` |
| `Job.passes` (FeatureCollection) | `passes` (FeatureCollection) |

### 9.2 Frontend Pass Type → Backend PassFeature

| Frontend (`src/types/domain/job.ts`) | Backend (`PassFeature`) |
|--------------------------------------|-------------------------|
| `Pass.geometry` (Polygon/MultiPolygon/MultiLineString) | `geometry` (Polygon/MultiPolygon/MultiLineString) |
| `Pass.properties.rows` (string[]) | `properties.rows` (string[]) |
| `Pass.properties.connections` (optional) | `properties.connections` (optional) |
| `Pass.properties.pendingPoints` (optional) | `properties.pendingPoints` (optional) |

### 9.3 Frontend JobMetadata → Backend job_schedules Columns

| Frontend (`JobMetadata`) | Backend Column |
|--------------------------|----------------|
| `field_id` | `field_id` |
| `pass_count` | `pass_count` |
| `row_count` | `row_count` |
| `acres` | `acres` |

**Additional Backend Fields:**
- `job_id`: Auto-generated unique identifier
- `robot_id`: Optional robot assignment
- `scheduled_date`: Optional scheduling date
- `status`: Job status (pending, scheduled, in_progress, completed, failed, cancelled)
- `created_at`, `updated_at`: Timestamps
- `created_by`: Optional user identifier
- `notes`: Optional job notes

### 9.4 GeoJSON Structure Consistency

Both frontend and backend use the same GeoJSON FeatureCollection structure:

```typescript
// Frontend (src/types/domain/job.ts)
interface Job {
  passes: GeoFeatureCollection<GeneralGeometry> & {
    features: Pass[]
  }
}

// Backend (PassesCollection)
class PassesCollection(BaseModel):
    type: str = "FeatureCollection"
    features: List[PassFeature]
```

**Geometry Types:**
- `Polygon`: Single-block passes with bounding box
- `MultiPolygon`: Multi-block passes with separate polygons per block
- `MultiLineString`: Legacy format for cross-block connected paths

### 9.5 Row Identifier Format

Both frontend and backend use the same row identifier format: `"block_id-row_id"` (e.g., `"1-42"`, `"2-15"`).

**Frontend:** `Pass.properties.rows: string[]` (e.g., `["1-1", "1-2", "2-1"]`)

**Backend:** `PassProperties.rows: List[str]` (same format)

This format is consistent throughout:
- `groupedGeometries.features[].properties.rows` (frontend)
- `activeSelection` (frontend job store)
- `pass.properties.rows` (frontend and backend)

## 10. Error Handling

### 10.1 HTTP Status Codes

| Status Code | Scenario | Example |
|-------------|----------|---------|
| 200 OK | Successful GET/PATCH request | Job retrieved or updated |
| 201 Created | Successful POST request | Job created |
| 204 No Content | Successful DELETE request | Job deleted |
| 400 Bad Request | Invalid request data or business logic violation | Invalid status transition, cannot delete non-pending job |
| 404 Not Found | Resource not found | Job or field not found |
| 422 Unprocessable Entity | Pydantic validation error | Invalid GeoJSON, negative values, missing required fields |
| 500 Internal Server Error | Database error or unexpected failure | Connection timeout, constraint violation |

### 10.2 Error Response Format

All error responses follow FastAPI's standard format:

```json
{
  "detail": "Error message describing what went wrong"
}
```

**Validation Errors (422):**
```json
{
  "detail": [
    {
      "loc": ["body", "pass_count"],
      "msg": "ensure this value is greater than or equal to 1",
      "type": "value_error.number.not_ge"
    }
  ]
}
```

### 10.3 Error Scenarios

**Invalid Status Transition (400):**
```json
{
  "detail": "Invalid status transition: completed -> in_progress"
}
```

**Cannot Delete Non-Pending Job (400):**
```json
{
  "detail": "Cannot delete job with status 'in_progress'. Only 'pending' or 'cancelled' jobs can be deleted."
}
```

**Job Not Found (404):**
```json
{
  "detail": "Job not found: job-field-123-550e8400-e29b-41d4-a716-446655440000"
}
```

**Field Not Found (404):**
```json
{
  "detail": "Field not found: field-123"
}
```

**Invalid GeoJSON (422):**
```json
{
  "detail": [
    {
      "loc": ["body", "passes", "features", 0, "geometry"],
      "msg": "Invalid geometry type",
      "type": "value_error"
    }
  ]
}
```

**Negative Values (422):**
```json
{
  "detail": [
    {
      "loc": ["body", "acres"],
      "msg": "ensure this value is greater than or equal to 0",
      "type": "value_error.number.not_ge"
    }
  ]
}
```

## 11. Testing Guidelines

### 11.1 Unit Tests for Pydantic Models

Test validation and serialization:

```python
import pytest
from app.schemas.job import CreateJobRequest, PassesCollection, PassFeature, PassProperties

def test_create_job_request_validation():
    """Test CreateJobRequest validation."""
    # Valid request
    request = CreateJobRequest(
        field_id="field-123",
        pass_count=5,
        row_count=42,
        acres=12.5,
        passes=PassesCollection(
            type="FeatureCollection",
            features=[...]
        )
    )
    assert request.field_id == "field-123"
    
    # Invalid: negative acres
    with pytest.raises(ValidationError):
        CreateJobRequest(acres=-1, ...)
    
    # Invalid: pass_count < 1
    with pytest.raises(ValidationError):
        CreateJobRequest(pass_count=0, ...)
```

### 11.2 Integration Tests for API Endpoints

Test complete request/response cycles:

```python
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_create_job():
    """Test job creation endpoint."""
    response = client.post("/api/v1/jobs", json={
        "field_id": "field-123",
        "pass_count": 2,
        "row_count": 12,
        "acres": 5.0,
        "passes": {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [[[-122.4194, 37.7749], ...]]
                    },
                    "properties": {
                        "rows": ["1-1", "1-2", "1-3"]
                    }
                }
            ]
        }
    })
    assert response.status_code == 201
    data = response.json()
    assert data["field_id"] == "field-123"
    assert data["status"] == "pending"
    assert data["job_id"].startswith("job-field-123-")

def test_list_jobs_with_filters():
    """Test job listing with filters."""
    # Create test jobs
    client.post("/api/v1/jobs", json={...})  # pending job
    client.post("/api/v1/jobs", json={...})  # scheduled job
    
    # Filter by status
    response = client.get("/api/v1/jobs?status=pending")
    assert response.status_code == 200
    data = response.json()
    assert all(job["status"] == "pending" for job in data["items"])

def test_update_job_status():
    """Test job status update."""
    # Create job
    create_response = client.post("/api/v1/jobs", json={...})
    job_id = create_response.json()["job_id"]
    
    # Update status
    update_response = client.patch(f"/api/v1/jobs/{job_id}", json={
        "status": "scheduled",
        "robot_id": "robot-luna-001"
    })
    assert update_response.status_code == 200
    assert update_response.json()["status"] == "scheduled"
    assert update_response.json()["robot_id"] == "robot-luna-001"

def test_delete_pending_job():
    """Test deleting a pending job."""
    create_response = client.post("/api/v1/jobs", json={...})
    job_id = create_response.json()["job_id"]
    
    delete_response = client.delete(f"/api/v1/jobs/{job_id}")
    assert delete_response.status_code == 204
    
    # Verify deletion
    get_response = client.get(f"/api/v1/jobs/{job_id}")
    assert get_response.status_code == 404

def test_cannot_delete_in_progress_job():
    """Test that in_progress jobs cannot be deleted."""
    create_response = client.post("/api/v1/jobs", json={...})
    job_id = create_response.json()["job_id"]
    
    # Update to in_progress
    client.patch(f"/api/v1/jobs/{job_id}", json={"status": "in_progress"})
    
    # Attempt deletion
    delete_response = client.delete(f"/api/v1/jobs/{job_id}")
    assert delete_response.status_code == 400
    assert "Cannot delete" in delete_response.json()["detail"]
```

### 11.3 Test Data Examples

**Realistic GeoJSON Passes:**
```python
SAMPLE_PASSES = {
    "type": "FeatureCollection",
    "features": [
        {
            "type": "Feature",
            "geometry": {
                "type": "Polygon",
                "coordinates": [[
                    [-122.4194, 37.7749],
                    [-122.4194, 37.7750],
                    [-122.4193, 37.7750],
                    [-122.4193, 37.7749],
                    [-122.4194, 37.7749]
                ]]
            },
            "properties": {
                "rows": ["1-1", "1-2", "1-3", "1-4", "1-5", "1-6"]
            }
        },
        {
            "type": "Feature",
            "geometry": {
                "type": "MultiPolygon",
                "coordinates": [[[
                    [-122.4195, 37.7751],
                    [-122.4195, 37.7752],
                    [-122.4194, 37.7752],
                    [-122.4194, 37.7751],
                    [-122.4195, 37.7751]
                ]], [[
                    [-122.4196, 37.7753],
                    [-122.4196, 37.7754],
                    [-122.4195, 37.7754],
                    [-122.4195, 37.7753],
                    [-122.4196, 37.7753]
                ]]]
            },
            "properties": {
                "rows": ["2-1", "2-2", "3-1", "3-2"],
                "connections": [[[-122.4194, 37.7752], [-122.4196, 37.7753]]]
            }
        }
    ]
}
```

### 11.4 Edge Cases to Test

1. **Empty Passes Array**: Should return 422 validation error
2. **Invalid Field ID**: Should handle gracefully (404 if field validation exists)
3. **Status Transitions**: Test all valid and invalid transitions
4. **Pagination**: Test `skip` and `limit` boundaries (0, max, negative values)
5. **Large Pass Counts**: Test with 100+ passes to ensure performance
6. **Concurrent Updates**: Test race conditions when multiple requests update the same job
7. **Missing Optional Fields**: Ensure all optional fields default correctly
8. **Invalid GeoJSON**: Test malformed geometries, missing coordinates, invalid types

### 11.5 Performance Testing

- **Large Pass Counts**: Create jobs with 100+ passes and measure response time
- **Pagination**: Test listing 1000+ jobs with pagination
- **Summary Aggregation**: Test field summary with 100+ jobs
- **Concurrent Requests**: Load test with 100+ simultaneous job creation requests

## 12. Job Status Workflow

### 12.1 Status State Machine

```
pending → scheduled → in_progress → completed
                      ↓
                   failed
        ↓
    cancelled
```

**Valid Transitions:**
- `pending` → `scheduled` (operator schedules job)
- `pending` → `cancelled` (operator cancels before scheduling)
- `scheduled` → `in_progress` (robot starts execution)
- `scheduled` → `cancelled` (operator cancels before execution)
- `in_progress` → `completed` (robot finishes successfully)
- `in_progress` → `failed` (robot encounters error)
- `failed` → `pending` (operator retries job)
- `failed` → `scheduled` (operator reschedules job)

**Terminal States:**
- `completed`: Job finished successfully (no further transitions)
- `cancelled`: Job was cancelled (no further transitions)

### 12.2 Status Transition Rules

| Current Status | Allowed New Status | Triggered By |
|----------------|-------------------|--------------|
| `pending` | `scheduled`, `cancelled` | Operator, System |
| `scheduled` | `in_progress`, `cancelled` | Robot, Operator |
| `in_progress` | `completed`, `failed` | Robot, System |
| `completed` | *(none)* | Terminal state |
| `failed` | `pending`, `scheduled` | Operator (retry/reschedule) |
| `cancelled` | *(none)* | Terminal state |

### 12.3 Endpoint Usage by Status

- **Create Job**: Always creates with status `pending`
- **Update Job**: Can update status following valid transitions
- **Delete Job**: Only allowed for `pending` or `cancelled` jobs
- **List Jobs**: Can filter by any status
- **Get Job**: Works for any status

### 12.4 Status Update Examples

**Schedule a Pending Job:**
```python
PATCH /api/v1/jobs/{job_id}
{
  "status": "scheduled",
  "scheduled_date": "2025-01-20",
  "robot_id": "robot-luna-001"
}
```

**Start Job Execution:**
```python
PATCH /api/v1/jobs/{job_id}
{
  "status": "in_progress"
}
```

**Complete Job:**
```python
PATCH /api/v1/jobs/{job_id}
{
  "status": "completed"
}
```

**Handle Failure:**
```python
PATCH /api/v1/jobs/{job_id}
{
  "status": "failed",
  "notes": "Robot encountered obstacle at row 42"
}
```

**Retry Failed Job:**
```python
PATCH /api/v1/jobs/{job_id}
{
  "status": "pending",
  "notes": "Retrying after obstacle removal"
}
```

## 13. Performance Considerations

### 13.1 Index Usage

The following indexes optimize common query patterns:

- **`idx_job_schedules_field_id`**: Fast filtering by field (used in list and summary endpoints)
- **`idx_job_schedules_status`**: Fast filtering by status (used in list endpoint)
- **`idx_job_schedules_robot_id`**: Fast filtering by robot (used in list endpoint)
- **`idx_job_schedules_scheduled_date`**: Fast date range queries (future calendar features)
- **`idx_job_schedules_created_at`**: Fast ordering by creation time (used in list endpoint)
- **`idx_job_schedules_field_status`**: Composite index for common filter combination (field + status)

### 13.2 JSONB Indexing

If queries need to filter or search within the `passes` JSONB column, consider adding a GIN index:

```sql
CREATE INDEX idx_job_schedules_passes_gin ON job_schedules USING GIN (passes);
```

This enables queries like:
```sql
SELECT * FROM job_schedules WHERE passes @> '{"features": [{"properties": {"rows": ["1-1"]}}]}';
```

However, this is typically not necessary for the current API endpoints, which treat `passes` as an opaque blob.

### 13.3 Pagination Limits

- **Default Limit**: 100 records per page
- **Maximum Limit**: 1000 records per page
- **Recommendation**: Frontend should implement client-side pagination for large result sets

### 13.4 Query Optimization for Summary Statistics

The field summary endpoint uses aggregate functions (`COUNT`, `SUM`) which benefit from the field_id index:

```sql
-- Optimized by idx_job_schedules_field_id
SELECT COUNT(*) FROM job_schedules WHERE field_id = 'field-123';

-- Optimized by idx_job_schedules_field_status (composite)
SELECT status, COUNT(*) FROM job_schedules WHERE field_id = 'field-123' GROUP BY status;
```

For fields with thousands of jobs, consider adding a materialized view or caching layer.

### 13.5 Large Pass Counts

Jobs with 100+ passes may have large JSONB payloads (several MB). Consider:

- **Compression**: Enable gzip compression in FastAPI middleware
- **Streaming**: For very large jobs, consider streaming responses or paginating passes
- **Selective Loading**: Add a query parameter to exclude `passes` from list responses (e.g., `?include_passes=false`)

## 14. Future Enhancements

### 14.1 Robot Assignment Workflow

- **Robot Selection**: UI for assigning available robots to jobs
- **Robot Availability**: Endpoint to check robot availability for a given date/time
- **Assignment Conflicts**: Validation to prevent double-booking robots
- **Robot History**: Track which robot executed each job

### 14.2 Job Scheduling Calendar Integration

- **Calendar View**: Display jobs on a calendar with scheduled dates
- **Date Range Queries**: Filter jobs by date range (`?start_date=2025-01-01&end_date=2025-01-31`)
- **Conflict Detection**: Warn when multiple jobs are scheduled for the same field/robot on overlapping dates
- **Recurring Jobs**: Support for repeating job schedules (daily, weekly, etc.)

### 14.3 Real-Time Status Updates via WebSockets

- **WebSocket Endpoint**: `/ws/jobs/{job_id}` for real-time status updates
- **Status Broadcast**: Push status changes to connected clients
- **Progress Tracking**: Stream progress updates (e.g., "Pass 3 of 5 completed")
- **Robot Telemetry**: Real-time location and sensor data during execution

### 14.4 Job Templates and Duplication

- **Template System**: Save job configurations as templates for reuse
- **Job Duplication**: Clone existing jobs with new job_id and reset status to `pending`
- **Template Library**: Shared templates across users/fields
- **Parameterized Templates**: Templates with placeholders (e.g., field_id, date)

### 14.5 Batch Job Operations

- **Bulk Create**: `POST /api/v1/jobs/batch` to create multiple jobs in one request
- **Bulk Update**: `PATCH /api/v1/jobs/batch` to update multiple jobs (e.g., reschedule all pending jobs)
- **Bulk Delete**: `DELETE /api/v1/jobs/batch` to delete multiple jobs (with status restrictions)
- **Transaction Safety**: Ensure all-or-nothing semantics for batch operations

### 14.6 Job History and Audit Trail

- **History Table**: Track all status changes with timestamps and user identifiers
- **Audit Log**: Log all create/update/delete operations for compliance
- **Change Diff**: Show what changed between job versions
- **Rollback**: Ability to revert job to previous state (if not yet executed)

### 14.7 Advanced Filtering and Search

- **Full-Text Search**: Search jobs by notes, field name, or other text fields
- **Date Range Filtering**: Filter by `created_at`, `updated_at`, or `scheduled_date` ranges
- **Acreage Filtering**: Filter jobs by acreage range (`?min_acres=10&max_acres=50`)
- **Complex Queries**: Support for AND/OR logic in filters

### 14.8 Job Dependencies and Workflows

- **Job Dependencies**: Define jobs that must complete before others can start
- **Workflow Engine**: Multi-step job workflows (e.g., "Prepare field" → "Apply treatment" → "Verify coverage")
- **Conditional Logic**: Jobs that trigger based on conditions (e.g., "If job X fails, create job Y")

### 14.9 Integration with External Systems

- **Robot API Integration**: Direct integration with robot control systems for status updates
- **Weather API**: Automatically reschedule jobs based on weather forecasts
- **Field Management System**: Sync job data with external field management platforms
- **Notification System**: Email/SMS alerts for job status changes

### 14.10 Performance and Scalability

- **Caching Layer**: Redis cache for frequently accessed jobs and summaries
- **Read Replicas**: Use read replicas for list/summary queries to reduce load on primary database
- **Job Archiving**: Archive completed jobs older than N months to separate table for performance
- **Horizontal Scaling**: Design for sharding by field_id if needed for very large deployments

---

## Appendix: Related Frontend Files

- **Job Types**: `src/types/domain/job.ts` - Complete type definitions for `Job`, `Pass`, `JobMetadata`, `RobotModel`
- **Job Store**: `src/stores/pages/dashboard/job-store.ts` - Zustand store managing job creation workflow state
- **Field API Types**: `src/types/api/fields.ts` - GeoJSON types and field data structures
- **Architecture Docs**: `src/docs/ARCHITECTURE.md` - Overall system architecture and patterns

