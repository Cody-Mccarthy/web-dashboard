# Styling Guide

This guide covers how to use Tailwind CSS classes with the custom color palette system in this application.

## Table of Contents

1. [Color Palette](#color-palette)
2. [Buttons](#buttons)
3. [Cards & Containers](#cards--containers)
4. [Forms & Inputs](#forms--inputs)
5. [Typography](#typography)
6. [Border Radius & Edge Softness](#border-radius--edge-softness)
7. [Alerts & Messages](#alerts--messages)
8. [Glass Effects](#glass-effects)
9. [Spacing & Layout](#spacing--layout)

## Color Palette

The color system automatically adapts to light and dark modes. Use these Tailwind classes:

### Tesla-Inspired Palette Philosophy

The TRIC Dashboard App uses a **cool, high-contrast palette** inspired by Tesla's immersive, map-centric interface design. This palette prioritizes:

- **Cool, High-Contrast Base**: Pure blacks (`#000000`) in dark mode and cool off-whites (`#FAFAFA`) in light mode create an immersive, map-focused experience that reduces visual noise and enhances satellite imagery contrast
- **Semantic Color Usage**: Blue for navigation/controls, orange for warnings, green for eco contexts only—avoiding color overload while maintaining clear visual hierarchy
- **Minimal Visual Noise**: Subtle borders, translucent overlays with backdrop blur, and high contrast text for glanceable information
- **Dark Mode First**: Default to dark mode for reduced glare, better map contrast, and a professional aesthetic aligned with automotive HMI best practices

This approach creates a clean, Tesla-inspired interface where UI elements don't compete with map content but instead layer intelligently over the primary visualization.

### Background Colors

```tsx
// Main background
<div className="bg-palette-bg">Page background</div>
// Light mode: #FAFAFA (cool off-white)
// Dark mode: #000000 (pure black for immersion)

// Surface colors (for cards, containers)
<div className="bg-palette-surface">Standard surface</div>
// Light mode: #FFFFFF (pure white)
// Dark mode: #1A1A1A (cool dark gray)

<div className="bg-palette-surface-elevated">Elevated surface (modals, dropdowns)</div>
// Light mode: #FFFFFF (pure white)
// Dark mode: #262626 (slightly lighter cool gray)

<div className="bg-palette-input-bg">Input backgrounds</div>
```

### Text Colors

```tsx
<h1 className="text-palette-primary">Primary text</h1>
// Light mode: #1A1A1A (cool near-black)
// Dark mode: #F0F0F0 (refined off-white)

<p className="text-palette-secondary">Secondary text</p>
// Light mode: #4B5563 (cool gray-600)
// Dark mode: #D1D5DB (cool gray-300)

<span className="text-palette-muted">Muted text (hints, placeholders)</span>
// Light mode: #9CA3AF (cool gray-400)
// Dark mode: #9CA3AF (cool gray-400)
```

High contrast text ensures readability in both light and dark modes, with cool gray tones that maintain visual hierarchy without warm undertones.

### Border Colors

```tsx
<div className="border border-palette-border">Standard border</div>
<div className="border-t border-palette-divider">Divider line</div>
<input className="border border-palette-input-border" />
```

### Accent Colors

```tsx
<button className="bg-palette-accent hover:bg-palette-accent-hover">
  Primary Action
</button>
// Accent: #007AFF (iOS blue) - use for primary actions, focus rings, selection borders
// Hover: #0051D5 (darker blue)

<span className="text-palette-accent">Accent text</span>

<div className="bg-palette-highlight">Highlight background</div>
<span className="text-palette-highlight">Highlight text</span>
// Highlight: #FF9500 (warning orange) - use for warnings, alerts, important notices
```

### Semantic Accent Colors

The palette provides three semantic accent colors aligned with Tesla's context-driven color model:

**Navigation Blue** (`palette-nav-blue`): Use for controls, focus rings, selection borders, active states
```tsx
<button className="border-l-palette-nav-blue">Selected item</button>
<input className="focus:ring-palette-nav-blue" />
<div className="bg-palette-nav-blue">Active control</div>
```

**Warning Orange** (`palette-warning-orange`): Use for alerts, cautions, important notices
```tsx
<div className="bg-palette-warning-orange/15 border border-palette-warning-orange/30">
  Warning: Action required
</div>
<span className="text-palette-warning-orange">Alert text</span>
```

**Eco Green** (`palette-eco-green`): Use for sustainability metrics, fuel efficiency, eco-friendly features only—do not use for general success states
```tsx
<div className="bg-palette-eco-green/10 border border-palette-eco-green/30">
  Fuel Efficiency: 85%
</div>
<span className="text-palette-eco-green">Eco metric</span>
```

### Semantic Colors

```tsx
// Eco Green (for sustainability/eco contexts only)
<div className="bg-palette-eco-green/15 border border-palette-eco-green/30">
  Eco Metric
</div>
<span className="text-palette-eco-green">Eco text</span>
// Use palette-eco-green for fuel efficiency, sustainability metrics, eco-friendly features
// Do NOT use for general success states—use blue for navigation/controls instead

// Error
<div className="bg-palette-error text-white">Error</div>
<span className="text-palette-error">Error text</span>
// Use for errors, failures, destructive actions

// Warning Orange
<div className="bg-palette-warning-orange/15 border border-palette-warning-orange/30">
  Warning
</div>
<span className="text-palette-warning-orange">Warning text</span>
// Use for warnings, alerts, cautions, high-priority notices

// Navigation Blue (same as accent)
<div className="bg-palette-nav-blue text-white">Info</div>
<span className="text-palette-nav-blue">Info text</span>
// Use for navigation, controls, focus states, active selections
```

## Tesla-Inspired Design Principles

The TRIC Dashboard App follows Tesla-inspired design principles for an immersive, map-centric interface:

### Cool, High-Contrast Palette
- **Pure blacks** (`#000000`) in dark mode and **cool off-whites** (`#FAFAFA`) in light mode create an immersive experience
- **Cool grays** (`#1A1A1A`, `#4B5563`, `#9CA3AF`) replace warm tones for better map contrast
- **Minimal warm tones** ensure satellite imagery and map overlays remain the visual focus

### Semantic Color Usage
- **Blue** (`#007AFF`) for navigation, controls, focus rings, selection borders, active states
- **Orange** (`#FF9500`) for warnings, alerts, cautions, high-priority notices
- **Green** (`#10B981`) for eco metrics, sustainability, fuel efficiency only—not general success
- **Red** for errors, failures, destructive actions
- Avoid color overload—use colors contextually, not decoratively

### Minimal Visual Noise
- **Subtle borders** (`#E5E7EB` light, `#374151` dark) provide structure without distraction
- **Translucent overlays** with backdrop blur (`bg-black/80 backdrop-blur-md`) allow map content to show through
- **No heavy shadows**—rely on elevation through color contrast and subtle borders

### Glanceable Typography
- **Bold sans-serif headings** for quick scanning
- **Compact spacing** (`px-3 py-2`, `text-xs`–`text-sm`) for information density
- **High contrast text** ensures readability in both light and dark modes

### Dark Mode First
- **Default to dark mode** for reduced glare, better map contrast, professional aesthetic
- **Translucent overlays** blend seamlessly with dark base, creating cohesive visual hierarchy
- **Map content** (raster tiles, vector layers) pops against dark backgrounds

## Typography & Spacing

The TRIC Dashboard uses a carefully crafted typography system optimized for Tesla's compact, glanceable aesthetic. The font stack prioritizes Inter—a modern, open-source sans-serif designed for UI legibility at small sizes.

#### Font Stack

```css
font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
```

**Inter Font Features:**
- Optimized x-height for readability at 12-16px sizes
- Excellent spacing and kerning for dense information displays
- Supports weights 400 (regular), 500 (medium), 600 (semibold), 700 (bold)
- Loaded via Google Fonts CDN with `display=swap` for FOUT prevention
- Fallback to system-ui ensures compatibility if CDN fails

**Usage:**
Inter is applied globally via `index.css` `:root` declaration. All components inherit this font stack automatically. No component-level overrides needed.

#### Text Size Hierarchy

Use Tailwind's text size utilities consistently across components:

```tsx
// Extra large - Primary branding, page titles
<h1 className="text-2xl font-bold text-white">TRIC Dashboard</h1>
// Size: 24px, Use: Header logo, main page headings

// Large - Section headings, prominent stats
<h2 className="text-lg font-semibold text-palette-primary">Field Summary</h2>
// Size: 18px, Use: Widget section titles, primary field info

// Base - Stat values, primary metrics
<p className="text-base font-bold text-white">1,234.5</p>
// Size: 16px, Use: Large stat displays (use sparingly—prefer text-sm for compactness)

// Small - Body text, stat values, labels
<p className="text-sm text-palette-text-secondary">Total Acreage</p>
// Size: 14px, Use: Most body text, stat values, descriptions, list items

// Extra small - Labels, hints, metadata
<span className="text-xs text-palette-text-muted">Last updated 2 hours ago</span>
// Size: 12px, Use: Widget titles (uppercase), field labels, timestamps, secondary metadata
```

**Tesla-Inspired Sizing Principles:**
- **Prefer smaller sizes**: Use `text-sm` (14px) for most content, `text-xs` (12px) for labels
- **Bold for emphasis**: Use `font-bold` (700) for stat values, `font-semibold` (600) for headings
- **Uppercase for labels**: Combine `text-xs uppercase tracking-wide` for compact, scannable labels
- **Avoid text-base**: Reserve 16px for rare cases where prominence is critical (prefer text-sm for compactness)

#### Spacing Patterns

Consistent spacing creates visual rhythm and improves scannability:

```tsx
// Compact container padding (widgets, cards)
<div className="p-2">Widget content</div>
// 8px padding - Tesla-style compact containers

// Compact gaps (flex/grid children)
<div className="flex gap-2">...</div>
<div className="grid gap-2">...</div>
// 8px gap - tight spacing for related elements

// Standard gaps (sections, groups)
<div className="flex gap-3">...</div>
<div className="space-y-3">...</div>
// 12px gap - balanced spacing for distinct groups

// Touch-friendly padding (interactive elements)
<button className="px-3 py-2">Action</button>
// 12px horizontal, 8px vertical - maintains >44px touch targets

// List item padding
<li className="px-4 py-3">List item</li>
// 16px horizontal, 12px vertical - ensures >44px height with content
```

**Spacing Principles:**
- **Compact by default**: Use `p-2` and `gap-2` (8px) for containers and related elements
- **Touch targets**: Ensure interactive elements have `py-2` minimum (8px) + content height ≥44px
- **Vertical rhythm**: Use `space-y-2` or `space-y-3` for stacked content
- **Horizontal balance**: Use `gap-3` (12px) for icon-to-text spacing in stat cards

#### Typography in Context

**Stat Cards (1x1 widgets):**
```tsx
<Widget size="1x1" title="Total Fields">
  <div className="flex items-start gap-3">
    <MapIcon className="h-8 w-8 text-palette-nav-blue" />
    <div>
      <p className="text-xl font-bold text-white">13</p>
      <p className="text-sm text-palette-text-secondary mt-1">Currently managed</p>
    </div>
  </div>
</Widget>
```
- Title: `text-xs uppercase` (Widget component default)
- Icon: `h-8 w-8` (32px) for prominence
- Stat value: `text-xl font-bold` (20px) for glanceability
- Label: `text-sm` (14px) for context
- Gap: `gap-3` (12px) for icon-text balance

**List Items (2x1 widgets):**
```tsx
<li className="px-4 py-3 border-l-4 hover:border-palette-nav-blue">
  <button className="w-full text-left">
    <span className="text-sm font-medium text-palette-text-primary">Field Name</span>
    <span className="text-xs text-palette-text-muted">123.4 acres</span>
  </button>
</li>
```
- Item name: `text-sm font-medium` (14px) for readability
- Metadata: `text-xs` (12px) for secondary info
- Padding: `px-4 py-3` (16px/12px) for touch targets

**Key Stats Grid (2x1 widgets):**
```tsx
<dl className="grid grid-cols-2 gap-x-3 gap-y-3">
  <div>
    <dt className="text-xs uppercase tracking-wide text-palette-text-secondary">
      Total Acres
    </dt>
    <dd className="text-sm font-bold text-white mt-1">1,234.5</dd>
  </div>
</dl>
```
- Label: `text-xs uppercase` (12px) for compact, scannable labels
- Value: `text-sm font-bold` (14px) for compact metrics
- Gap: `gap-x-3 gap-y-3` (12px) for grid spacing

#### Accessibility Considerations

**Contrast Ratios:**
- All text meets WCAG AA standards (≥4.5:1 for normal text, ≥3:1 for large text)
- Primary text (white on black/80): ~15:1 ratio
- Secondary text (gray-300 on black/80): ~8:1 ratio
- Muted text (gray-400 on black/80): ~5:1 ratio

**Touch Targets:**
- All interactive elements maintain ≥44px height/width (iOS/Android guidelines)
- Buttons use `px-3 py-2` minimum (12px/8px) + content height
- List items use `py-3` (12px) ensuring 44-48px total height

**Font Rendering:**
- `text-rendering: optimizeLegibility` enables kerning and ligatures
- `-webkit-font-smoothing: antialiased` improves rendering on macOS/iOS
- `-moz-osx-font-smoothing: grayscale` improves rendering on Firefox/macOS

#### Testing Checklist

- [ ] Verify Inter font loads (check Network tab for woff2 files)
- [ ] Check text rendering in dark mode (white on black) for crispness
- [ ] Confirm no layout shifts during font load (display=swap)
- [ ] Test on Chrome, Firefox, Safari for consistent rendering
- [ ] Verify contrast ratios with browser dev tools (≥4.5:1)
- [ ] Check touch targets on mobile (≥44px height/width)
- [ ] Test with long text for truncation/wrapping behavior
- [ ] Verify responsive spacing on 320px (mobile) and 1920px (desktop) widths

## Border Radius & Edge Softness

The TRIC Dashboard App uses a centralized border radius system via custom Tailwind utilities defined in `index.css`. This ensures consistent soft edges across all overlay components while maintaining the Tesla-inspired minimal aesthetic.

### Centralized Utilities

Two custom utilities are defined in `src/index.css` using the `@layer utilities` directive:

- **`.rounded-soft`** (8px): Primary utility for all overlay components (widgets, sidebars, headers, mobile sheets, buttons, cards)
- **`.rounded-softer`** (12px): For larger elements like modals, dialogs, or prominent cards where more pronounced rounding enhances visual hierarchy
- **`.rounded-none`** (0px): Reserved for truly sharp elements like dividers, borders, or specific design accents where precision is critical

These utilities are integrated with Tailwind's system, allowing responsive and state variants (e.g., `md:rounded-soft`, `hover:rounded-soft`).

### Usage Guidelines

**Overlay Components:**
```tsx
// Widget overlay variant
<Widget size="1x1" variant="overlay" className="rounded-soft">
  {/* Widget content */}
</Widget>

// Sidebar container
<aside className="...bg-black/80 rounded-soft">
  {/* Sidebar content */}
</aside>

// Mobile bottom sheet
<aside className="...bg-black/90 rounded-soft">
  {/* Mobile widgets */}
</aside>
```

**Headers:**
```tsx
// Fixed header
<header className="...bg-black/80 rounded-soft">
  {/* Header content */}
</header>

// Floating map header
<header className="...bg-transparent rounded-soft">
  {/* Map controls */}
</header>
```

**Buttons:**
```tsx
<button className="...rounded-soft px-3 py-2">
  Action
</button>
```

**Larger Elements:**
```tsx
// Modal or dialog
<div className="...bg-palette-surface-elevated rounded-softer">
  {/* Modal content */}
</div>
```

### Modification Instructions

To adjust the global border radius values, edit the utility definitions in `src/index.css` (lines ~155-163). Changes to these values will automatically propagate to all components using these classes, ensuring consistent visual updates across the application.

**Example:**
```css
@layer utilities {
  .rounded-soft {
    border-radius: 8px; /* Change this value to adjust all overlay components */
  }

  .rounded-softer {
    border-radius: 12px; /* Change this value for larger elements */
  }
}
```

### Tesla Design Context

The 8px radius aligns with Tesla's actual interface designs, which use subtle rounding to soften edges while maintaining a minimal, industrial aesthetic. This replaces the previous "sharp corners" approach (0px radius) with "soft edges" for better visual approachability and a more modern, touch-friendly interface. The centralized system ensures consistency across all overlay components while allowing easy global adjustments.

**Cross-References:**
- Font import and global styles: `src/index.css` lines 1, 49-56
- Widget padding: `src/pages/Dashboard/components/widgets/Widget.tsx` line 34
- Header logo text: `src/components/layout/Header/index.tsx` line 11
- View typography: `src/pages/Dashboard/views/OverviewView/index.tsx`, `src/pages/Dashboard/views/FieldView/index.tsx`
- Tesla design principles: See "Tesla-Inspired Design Principles" section above
- Layout architecture: `src/docs/REDESIGN_PLAN.md` Step 1

**Modification Points:**
- To change font: Update `@import` URL and `font-family` in `src/index.css`
- To adjust sizes: Update Tailwind classes in components (prefer text-sm/text-xs for compactness)
- To change spacing: Update `p-*` and `gap-*` utilities (maintain p-2/gap-2 for Tesla aesthetic)
- To add font weights: Update Google Fonts URL with additional weights (e.g., `wght@300;400;500;600;700;800`)

### Audit Results and Enforcement

A comprehensive audit of the codebase identified and standardized all border-radius usage to the centralized `rounded-soft` utility (8px). This ensures visual consistency across all overlay components while preserving intentional design exceptions.

**Audit Summary:**
- **4 files updated**: `Widget.tsx`, `ErrorBoundary.tsx`, `MapView/index.tsx`, `FieldView/index.tsx`
- **6 instances replaced**: All hardcoded `rounded-lg` and `rounded-md` classes replaced with `rounded-soft`
- **Components already compliant**: MapSidebar, MapMobileWidgets, Header, and MapHeader were already using `rounded-soft` correctly

**Intentional Exceptions:**
The following exceptions are preserved by design and should not be changed:

- **Circular elements** (`rounded-full`): Use for badges, avatars, color swatches, and drag handles
  - Example: Status badges in `FieldView/index.tsx` (line 135), color swatches (line 210)
  - Example: Drag handles in `MapMobileWidgets/index.tsx` (line 89)
  - Rationale: Circular elements require full rounding for visual consistency

- **Sharp accents** (`rounded-none`): Use for specific design accents where precision is critical
  - Example: FieldSelector dropdown uses `rounded-none` for a sharp, industrial accent
  - Rationale: Creates visual hierarchy and differentiation from soft overlay containers

**Enforcement Guidelines:**
- **Use `rounded-soft`** for all overlay components: widgets, sidebars, headers, cards, buttons, error boundaries
- **Use `rounded-softer`** for larger elements: modals, dialogs, prominent cards where more pronounced rounding enhances hierarchy
- **Avoid Tailwind defaults**: Do not use `rounded-lg`, `rounded-md`, `rounded-xl`, etc. Use centralized utilities instead
- **Preserve intentional exceptions**: Only use `rounded-full` for circular elements and `rounded-none` for sharp accents

**Code Review Checklist:**
When reviewing pull requests, verify:
- [ ] No hardcoded `rounded-{size}` classes (e.g., `rounded-lg`, `rounded-md`) except justified exceptions
- [ ] All overlay components use `rounded-soft` for consistent 8px rounding
- [ ] Circular elements use `rounded-full` appropriately (badges, swatches, handles)
- [ ] Sharp accents use `rounded-none` only when intentional design differentiation is needed
- [ ] Consistency across related elements (e.g., all error containers use `rounded-soft`)

**Reference:**
- Centralized utilities defined in `src/index.css` lines 155-163
- See "Border Radius & Edge Softness" section above for usage guidelines
- See "Tesla-Inspired Design Principles" section for design context
- See "Typography" section for related styling patterns

---

## Buttons

### Primary Button

```tsx
<button className="bg-palette-nav-blue hover:bg-palette-nav-blue/80 text-white px-5 py-2.5 text-sm font-medium transition-colors duration-200">
  Primary Action
</button>
```

**Note**: Use `palette-nav-blue` for primary actions; reserve `palette-eco-green` for eco-specific CTAs (e.g., "View Sustainability Report").

### Secondary Button

```tsx
<button className="bg-palette-button-bg border border-palette-border hover:bg-palette-button-hover text-palette-primary px-5 py-2.5 text-sm font-medium transition-colors duration-200">
  Secondary Action
</button>
```

### Icon Button

```tsx
<button className="p-1.5 bg-palette-button-bg border border-palette-border text-palette-primary hover:bg-palette-button-hover transition-colors duration-200">
  <Icon className="w-4 h-4" />
</button>
```

## Cards & Containers

### Standard Card

```tsx
<div className="bg-palette-surface-elevated border border-palette-border shadow-sm p-8">
  <h2 className="text-xl font-semibold text-palette-primary mb-2">
    Card Title
  </h2>
  <p className="text-palette-secondary text-sm">Card content</p>
</div>
```

## Forms & Inputs

### Text Input

```tsx
<input
  type="text"
  className="w-full bg-palette-input-bg border border-palette-input-border px-4 py-2 text-palette-primary text-sm focus:outline-none focus:ring-2 focus:ring-palette-accent focus:border-palette-accent transition-colors"
  placeholder="Enter text"
/>
```

### Textarea

```tsx
<textarea
  className="w-full bg-palette-input-bg border border-palette-input-border px-4 py-2 text-palette-primary text-sm focus:outline-none focus:ring-2 focus:ring-palette-accent focus:border-palette-accent transition-colors resize-none"
  rows={4}
  placeholder="Enter description"
/>
```

### Select Dropdown

```tsx
<select className="w-full bg-palette-input-bg border border-palette-input-border px-4 py-2 text-palette-primary text-sm focus:outline-none focus:ring-2 focus:ring-palette-accent focus:border-palette-accent transition-colors">
  <option>Option 1</option>
  <option>Option 2</option>
</select>
```

### Form Label

```tsx
<label className="block text-sm font-medium text-palette-primary mb-2">
  Label Text
</label>
```

### Form Group

```tsx
<div className="space-y-4">
  <div>
    <label className="block text-sm font-medium text-palette-primary mb-2">
      Email
    </label>
    <input
      type="email"
      className="w-full bg-palette-input-bg border border-palette-input-border rounded px-4 py-2 text-palette-primary text-sm focus:outline-none focus:ring-2 focus:ring-palette-accent focus:border-palette-accent"
    />
  </div>
</div>
```

## Typography

### Headings

```tsx
<h1 className="text-3xl font-semibold text-palette-primary mb-2 sm:text-4xl">
  Heading 1
</h1>

<h2 className="text-2xl font-semibold text-palette-primary mb-2">
  Heading 2
</h2>

<h3 className="text-xl font-semibold text-palette-primary mb-2">
  Heading 3
</h3>

<h4 className="text-lg font-medium text-palette-primary mb-1">
  Heading 4
</h4>
```

### Body Text

```tsx
<p className="text-base text-palette-primary">
  Regular body text
</p>

<p className="text-sm text-palette-secondary">
  Small secondary text
</p>

<p className="text-xs text-palette-muted">
  Extra small muted text
</p>
```

### Text Hierarchy

```tsx
<div>
  <h2 className="text-xl font-semibold text-palette-primary mb-2">
    Section Title
  </h2>
  <p className="text-base text-palette-secondary mb-4">
    Section description
  </p>
  <p className="text-sm text-palette-muted">
    Additional notes
  </p>
</div>
```

## Alerts & Messages

### Success Message

```tsx
<div className="bg-palette-eco-green/15 border border-palette-eco-green/30 px-4 py-3">
  <div className="text-palette-eco-green font-medium text-sm mb-0.5">
    Success
  </div>
  <div className="text-palette-secondary text-xs leading-relaxed">
    Operation completed successfully
  </div>
</div>
```

**Note**: Use `palette-eco-green` for eco or sustainability success contexts only. For general success states in navigation or controls, use `palette-nav-blue` instead.

### Error Message

```tsx
<div className="bg-palette-error/15 border border-palette-error/30 px-4 py-3">
  <div className="text-palette-error font-medium text-sm mb-0.5">
    Error
  </div>
  <div className="text-palette-secondary text-xs leading-relaxed">
    Something went wrong
  </div>
</div>
```

### Warning Message

```tsx
<div className="bg-palette-highlight/15 border border-palette-highlight/30 px-4 py-3">
  <div className="text-palette-highlight font-medium text-sm mb-0.5">
    Warning
  </div>
  <div className="text-palette-secondary text-xs leading-relaxed">
    Important notice - action required
  </div>
</div>
```

### Info Message

```tsx
<div className="bg-palette-nav-blue/15 border border-palette-nav-blue/30 px-4 py-3">
  <div className="text-palette-nav-blue font-medium text-sm mb-0.5">
    Information
  </div>
  <div className="text-palette-secondary text-xs leading-relaxed">
    Additional details available
  </div>
</div>
```

**Note**: Use `palette-nav-blue` for information and navigation contexts, aligning with the Tesla-inspired design where blue is the primary accent for information and navigation.

## Glass Effects (DEPRECATED)

⚠️ **Glass effects have been deprecated in favor of solid backgrounds for a more professional, industrial aesthetic.**

### Migration Guide

**Old Pattern:**
```tsx
<div className="glass-strong border-palette-border rounded-md p-8">
  Content
</div>
```

**New Pattern:**
```tsx
<div className="bg-palette-surface-elevated border border-palette-border shadow-sm p-8">
  Content
</div>
```

### New Color Variables

Use these new solid color utilities:
- `bg-palette-button-bg` - Solid button backgrounds
- `bg-palette-button-hover` - Button hover state
- `bg-palette-dropdown-bg` - Dropdown backgrounds
- `bg-palette-dropdown-hover` - Dropdown item hover
- `bg-palette-dropdown-selected` - Selected dropdown item
- `border-palette-selection-accent` - Left-border accent for selection

## Selection States

Use the left-border pattern for clear visual hierarchy in lists and dropdowns:

### Unselected Item
```tsx
<button className="block w-full text-left px-3 py-2 text-xs font-medium text-palette-secondary hover:text-palette-primary hover:bg-palette-dropdown-hover hover:border-l-palette-selection-accent/30 border-l-2 border-transparent transition-colors duration-200">
  Unselected Item
</button>
```

### Selected Item
```tsx
<button className="block w-full text-left px-3 py-2 text-xs font-medium text-palette-primary bg-palette-dropdown-selected border-l-2 border-l-palette-nav-blue transition-colors duration-200">
  Selected Item
</button>
```

**Note**: Blue left border (`border-l-palette-nav-blue`) indicates active selection, aligning with Tesla's navigation cues. The `palette-selection-accent` variable now points to blue (`#007AFF`) for consistency.

**Cross-References**:
- See `REDESIGN_PLAN.md` Step 1 for layout/overlay architecture and palette rationale
- See `index.css` for full color variable definitions
- Note that subsequent phases will refine typography, borders, and shadows to complete Tesla aesthetic

### Key Principles
- **Soft edges**: Use `rounded-soft` (8px) for consistent, approachable rounding across overlay components
- **Left-border accent**: 2px solid accent border on selected items
- **Subtle hover**: 30% opacity accent border on hover
- **Solid backgrounds**: Full opacity colors, no transparency or blur
- **Compact spacing**: `px-3 py-2` for list items, `p-1.5` for icon buttons
- **Small text**: `text-xs` for compact, professional appearance

## Widget Examples

Widgets encapsulate dashboard functionality inside reusable containers defined in `pages/Dashboard/components/widgets/Widget.tsx`. The system supports size variants (`1x1`, `2x1`, `1x2`, `2x2`) to align content within the responsive grid. Every widget adheres to the Tesla-inspired aesthetic: soft edges (`rounded-soft`), solid surfaces, and palette-driven accents.

### Layer Control Widget

- **Purpose**: Toggle visibility for treatment blocks, row geometries, and dynamic zones.
- **Location**: `pages/Dashboard/views/LayerControlView/index.tsx`
- **Size**: `1x2` (single column, double height for scrollable content)
- **Features**: Collapsible header, dynamic checkbox list, icons, color swatches, responsive spacing.

**Widget Container**
```tsx
<Widget
  size="1x2"
  className={className}
  aria-label="Layer visibility controls"
>
  {/* Widget content */}
</Widget>
```

**Collapsible Header**
```tsx
<button
  type="button"
  onClick={handleHeaderToggle}
  onKeyDown={handleHeaderKeyDown}
  aria-expanded={!isCollapsed}
  aria-controls="layer-list"
  className="w-full flex items-center justify-between mb-3 text-sm font-semibold text-palette-primary cursor-pointer hover:text-palette-accent transition-colors duration-200 focus:outline-none"
>
  <span>Layer Visibility</span>
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none">
    <path
      d={isCollapsed ? 'M5 15l7-7 7 7' : 'M19 9l-7 7-7-7'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
</button>
```

**Checkbox with Color Swatch**
```tsx
<div className="flex items-center gap-3 py-1.5 md:gap-2 md:py-0 cursor-pointer group">
  <div
    className="w-3 h-3 rounded-industrial border border-palette-border shrink-0"
    style={{ backgroundColor: '#FDBA74' }}
    aria-hidden="true"
  />
  <input
    id="layer-toggle-parking"
    type="checkbox"
    checked={isVisible}
    onChange={() => toggleLayer('parking')}
    aria-label="Parking Zones"
    className="w-4 h-4 rounded-industrial border-2 border-palette-border bg-palette-input-bg checked:bg-palette-accent checked:border-palette-accent focus:outline-none focus:ring-2 focus:ring-palette-accent focus:ring-offset-2 cursor-pointer transition-colors duration-200"
  />
  <label
    htmlFor="layer-toggle-parking"
    className="text-xs font-medium text-palette-primary group-hover:text-palette-accent transition-colors duration-200 cursor-pointer select-none truncate"
  >
    Parking Zones
  </label>
</div>
```

**Scrollable List Container**
```tsx
<div
  id="layer-list"
  className="space-y-2 max-h-64 overflow-y-auto scrollbar-hide"
>
  <div className="space-y-1">
    {coreLayers.map((layerId) => (
      <LayerCheckbox key={layerId} layerId={layerId} />
    ))}
  </div>
  <div className="border-t border-palette-divider pt-3">
    <p className="mb-2 text-xs font-medium text-palette-secondary">
      Additional Zones
    </p>
    <div className="space-y-1">
      {Object.keys(zones).map((zoneKey) => (
        <LayerCheckbox
          key={zoneKey}
          layerId={zoneKey}
          color={getZoneColor(zoneKey).fill}
        />
      ))}
    </div>
  </div>
</div>
```

**Styling Principles**
- **Soft edges**: `rounded-soft` (8px) maintains the Tesla-inspired minimal aesthetic.
- **Solid backgrounds**: `bg-palette-input-bg` for default states, `bg-palette-accent` when checked.
- **Palette colors**: All accents come from `palette-*` tokens for dark/light consistency.
- **Compact spacing**: `gap-2` on desktop, `gap-3` on mobile to balance density and tap targets.
- **Typography**: `text-xs` labels, `text-sm` headers for hierarchy.
- **Transitions**: `transition-colors duration-200` smoothes hover and focus interactions.
- **Focus states**: `focus:ring-2 focus:ring-palette-accent` supports keyboard navigation.
- **Hover feedback**: `group-hover:text-palette-accent` reinforces interactivity.
- **Scrollable content**: `max-h-64 overflow-y-auto scrollbar-hide` prevents overflow while preserving layout.

**Responsive Behavior**
- Desktop: Compact gaps and padding (`md:gap-2`, `md:py-0`), widget expanded by default.
- Mobile: Larger tap targets (`gap-3`, `py-1.5`), widget collapses to save space.
- Breakpoints rely on Tailwind `md:` modifiers for consistent behavior.

**Accessibility**
- ARIA attributes (`aria-expanded`, `aria-controls`, `aria-label`) communicate state.
- Headers use semantic `<button>` elements; labels bind via `htmlFor`.
- Focus rings and keyboard handlers ensure toggles are operable without a mouse.

**Color Swatches**
- Provide immediate recognition between UI controls and map overlays.
- `style={{ backgroundColor: fill }}` syncs swatches to runtime color assignments.
- `border-palette-border` delineates swatches against the surface.

**Icons**
- Inline SVG keeps bundle size low and respects current color.
- 12px sizing (`w-3 h-3`) stays aligned with compact typography.
- Zone-specific glyphs reinforce meaning (Parking “P”, Hazard triangle, Water droplet).

**Empty States**
- Display `No additional zones available` using `text-xs text-palette-muted`.
- Only render when `Object.keys(zones).length === 0` to avoid noise.

**Loading & Error States**
- Center messaging with `flex items-center justify-center`.
- Loading copy: “Loading layer controls...” (`text-palette-secondary`).
- Error copy: `Error: {message}` (`text-palette-error`).
- No selection state: “Select a field to control layer visibility.”

**Integration**
- Positioned after `FieldInfoView` and `RowGeometriesWidget` in `MapSidebar` and `MapMobileWidgets`.
- Conditional rendering tied to `selectedSource` keeps overview mode clean.
- Widget size aligns with neighboring components for visual rhythm.

**Cross-References**
- Implementation details: `pages/Dashboard/views/LayerControlView/index.tsx`
- Architecture and data flow: `docs/ARCHITECTURE.md` (Layer Control System section)

## Zone Color Palette

Zone colors provide semantic styling for map overlays such as parking, hazard, fuel, road, and water features. Unlike the rotating treatment block palette, each zone color is fixed so users can rely on consistent cues across fields. Colors live in `pages/Dashboard/utils/colors.ts` via the `ZONE_COLORS` mapping and the `getZoneColor()` helper, which returns both fill and outline hues.

- **Parking Zones**: Fill `#FDBA74`, outline `#F59E0B`. Warm orange suggests designated parking without conflating with hazard red.
- **Hazard Zones**: Fill `#EF4444`, outline `#DC2626`. Vivid red emphasizes danger and restricted access.
- **Fuel Zones**: Fill `#10B981`, outline `#059669`. Green communicates resources and operational readiness.
- **Road Zones**: Fill `#6B7280`, outline `#4B5563`. Neutral gray keeps infrastructure visible without overpowering overlays.
- **Water Zones**: Fill `#3B82F6`, outline `#2563EB`. Blue naturally maps to water features and irrigation.
- **Default Zone**: Fill `#9CA3AF`, outline `#6B7280` for unknown or fallback types.

Implementation excerpt:

```typescript
const ZONE_COLORS: Record<string, string> = {
  parking: '#FDBA74',
  hazard: '#EF4444',
  fuel: '#10B981',
  road: '#6B7280',
  water: '#3B82F6',
  default: '#9CA3AF',
}

export function getZoneColor(zoneKey: string): { fill: string; outline: string } {
  const normalisedKey = zoneKey.toLowerCase()
  const fill = ZONE_COLORS[normalisedKey] ?? ZONE_COLORS.default
  const outline = darkenColor(fill, 20)
  return { fill, outline }
}
```

**Usage in Map Layers**

- `Dashboard` converts zone definitions into `LayerConfig` objects:
  - Fill layer: `paint: { 'fill-color': fill, 'fill-opacity': 0.3 }`
  - Outline layer: `paint: { 'line-color': outline, 'line-width': 2 }`
- `LayerControlView` renders swatches with `style={{ backgroundColor: fill }}` for quick recognition.

**Styling Principles**

- Semantic meaning over aesthetics—colors match context (red = hazard, blue = water).
- Contrast verified against light and dark base maps (minimum 3:1).
- Fills stay at 30% opacity so satellite imagery and basemap details remain visible.
- Outlines darkened by 20% for separation, implemented via `darkenColor`.
- Color is supplemented with labels and icons for accessibility.

**Extending the Palette**

1. Add a key to `ZONE_COLORS`.
2. Pick a hue that conveys meaning and passes contrast checks.
3. Verify `LayerControlView` swatch and map overlays in both light/dark modes.
4. Document the new zone here with rationale.

**Comparison with Treatment Block Colors**

- Treatment blocks rotate through a 12-color palette via `getBlockColor(blockId)` purely for differentiation.
- Zones use semantic colors via `getZoneColor(zoneKey)` for instant recognition.
- Blocks are numerous (10–100 per field) and keyed by numeric IDs; zones are few and keyed by type strings.

**Cross-References**

- Implementation: `pages/Dashboard/utils/colors.ts`
- Dashboard usage: `pages/Dashboard/index.tsx`
- Layer control swatches: `pages/Dashboard/views/LayerControlView/index.tsx`
- Architecture overview: `docs/ARCHITECTURE.md` (LayerManager section 10)

## Spacing & Layout

### Consistent Spacing

```tsx
// Use Tailwind spacing scale
<div className="space-y-4">          {/* Vertical spacing */}
<div className="space-x-4">          {/* Horizontal spacing */}
<div className="p-6">                {/* Padding */}
<div className="px-4 py-2">          {/* Specific padding */}
<div className="mb-4">                {/* Margin bottom */}
<div className="gap-6">              {/* Grid/Flex gap */}
```

### Responsive Layout

```tsx
// Stack on mobile, side-by-side on desktop
<div className="flex flex-col md:flex-row gap-4">
  <div className="flex-1">Column 1</div>
  <div className="flex-1">Column 2</div>
</div>

// Grid layout
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
  <div>Item 1</div>
  <div>Item 2</div>
  <div>Item 3</div>
</div>
```

### Container Widths

```tsx
// Full width
<div className="w-full">

// Constrained width
<div className="max-w-7xl mx-auto px-6">

// Responsive padding
<div className="px-4 sm:px-6 lg:px-8">
```

## Common Patterns

### Page Layout

```tsx
<div className="min-h-screen bg-palette-bg text-palette-primary">
  <div className="max-w-7xl mx-auto px-6 py-8">
    <h1 className="text-3xl font-semibold text-palette-primary mb-4">
      Page Title
    </h1>
    {/* Page content */}
  </div>
</div>
```

### Card Grid

```tsx
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
  {items.map((item) => (
    <div key={item.id} className="bg-palette-surface-elevated border border-palette-border shadow-sm p-6">
      {/* Card content */}
    </div>
  ))}
</div>
```

### Form Layout

```tsx
<form className="bg-palette-surface-elevated border border-palette-border shadow-sm p-8 max-w-2xl">
  <div className="space-y-6">
    <div>
      <label className="block text-sm font-medium text-palette-primary mb-2">
        Field Label
      </label>
      <input
        type="text"
        className="w-full bg-palette-input-bg border border-palette-input-border px-4 py-2 text-palette-primary focus:outline-none focus:ring-2 focus:ring-palette-accent"
      />
    </div>
    <button
      type="submit"
      className="bg-palette-accent hover:bg-palette-accent-hover text-white px-6 py-2.5 text-sm font-medium transition-colors"
    >
      Submit
    </button>
  </div>
</form>
```

### Loading State

```tsx
<div className="flex items-center justify-center p-8">
  <div className="text-palette-secondary text-sm">Loading...</div>
</div>
```

### Empty State

```tsx
<div className="text-center py-12">
  <p className="text-palette-secondary text-sm mb-2">No items found</p>
  <button className="bg-palette-accent hover:bg-palette-accent-hover text-white px-4 py-2 text-sm">
    Add Item
  </button>
</div>
```

## Best Practices

1. **Always use palette colors** - Never use raw Tailwind colors like `bg-gray-500` or `text-blue-600`. Use `bg-palette-surface` and `text-palette-primary` instead.

2. **Consistent spacing** - Use Tailwind's spacing scale (4, 6, 8, etc.) for consistency.

3. **Responsive design** - Always consider mobile first. Use `sm:`, `md:`, `lg:` breakpoints.

4. **Transitions** - Add `transition-colors duration-200` or `transition-all duration-200` for smooth color changes.

5. **Focus states** - Always include focus styles for accessibility:
   ```tsx
   className="focus:outline-none focus:ring-2 focus:ring-palette-accent"
   ```

6. **Semantic colors** - Use semantic colors (success, error, warning, info) for their intended purposes.

7. **Soft edges** - Use `rounded-soft` (8px) for consistent, approachable rounding across all overlay components, maintaining the Tesla-inspired minimal aesthetic while improving visual approachability.

8. **Left-border selection** - Use the left-border pattern (`border-l-2 border-l-palette-selection-accent`) for clear selection states in lists and dropdowns.

