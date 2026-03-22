# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Next.js 16.2.0 application called "Mockup Studio" - a 3D product mockup generator built with v0.app. The application allows users to create and customize 3D product mockups with various materials, colors, and backgrounds.

## Development Commands

```bash
# Start development server
npm run dev
# or
pnpm dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint
```

## Architecture Overview

### Core Structure
- **Next.js App Router**: Uses the `app/` directory structure with React Server Components
- **TypeScript**: Strict mode enabled with ES6 target
- **3D Graphics**: Built with Three.js, @react-three/fiber, and @react-three/drei
- **UI Framework**: shadcn/ui components with Radix UI primitives and Tailwind CSS
- **State Management**: React hooks with session persistence

### Key Directories
- `app/` - Next.js app router pages and API routes
- `components/mockup-editor/` - Core 3D editor functionality
- `components/ui/` - Reusable UI components (shadcn/ui)
- `hooks/` - Custom React hooks
- `lib/` - Utility functions
- `public/` - Static assets and 3D models

### Main Application Flow
The application is centered around a single-page MockupEditor component that:
1. Loads editor sessions from localStorage with persistence
2. Manages editor state through a session object containing layers, materials, colors, etc.
3. Renders a 3D canvas alongside control panels for customization
4. Supports dynamic model loading and real-time editing

### Editor Components Structure
- `MockupEditor` - Main container component with session management
- `MockupCanvas` - Three.js/R3F canvas for 3D rendering
- `EditorSidebar` - Navigation between editor panels
- Panel components: `EditPanel`, `ModelsPanel`, `ColorPanel`, `MaterialPanel`, `BackgroundPanel`, `ExportPanel`
- `editor-session.ts` - Session state management and persistence

### Configuration
- **shadcn/ui**: Configured with "new-york" style, RSC enabled, CSS variables for theming
- **Next.js**: TypeScript build errors ignored, image optimization disabled
- **Path aliases**: `@/*` maps to root directory
- **Package manager**: Uses pnpm with lock file

### 3D Graphics Stack
- Three.js for core 3D functionality
- React Three Fiber for React integration
- Drei for common 3D utilities and controls
- Dynamic model loading with error handling and recovery

### Development Notes
- Client-side only rendering for 3D editor (uses `"use client"` and `ssr: false`)
- Editor state persists across sessions via localStorage
- Robust error handling for WebGL context loss and session loading
- Built to work with v0.app for continued development and deployment