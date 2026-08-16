# MecânicaFlow - AI Development Rules

## Tech Stack
- **React 18 & TypeScript**: Core framework for building the user interface with type safety.
- **Vite**: Fast build tool and development server.
- **Tailwind CSS**: Utility-first CSS framework for all styling needs.
- **shadcn/ui**: Accessible and customizable UI components built on Radix UI.
- **Lucide React**: Standard library for all application icons.
- **React Router 6**: Handles all client-side routing and navigation.
- **TanStack Query (React Query)**: Manages server state and data fetching.
- **Recharts**: Used for all data visualizations and dashboard charts.
- **Sonner**: Library for toast notifications and user feedback.
- **Zod & React Hook Form**: Schema-based validation and efficient form management.

## Development Guidelines

### 1. Styling & Layout
- **Tailwind Only**: Use Tailwind CSS classes for all styling. Avoid creating new `.css` files.
- **Responsive Design**: Always ensure components are mobile-friendly using Tailwind's responsive prefixes (`sm:`, `md:`, `lg:`).
- **Design Tokens**: Use the CSS variables defined in `index.css` (e.g., `bg-primary`, `text-status-success`) to maintain theme consistency.

### 2. Component Architecture
- **shadcn/ui**: Always check if a component exists in `src/components/ui/` before building a custom one.
- **Small Components**: Keep components focused and under 100 lines of code. Refactor into smaller sub-components when they grow too large.
- **Icons**: Use `lucide-react` for all icons. Maintain consistent sizing (usually `w-4 h-4` or `w-5 h-5`).

### 3. State Management
- **Global State**: Use `src/contexts/AppContext.tsx` for data that needs to persist (stored in LocalStorage).
- **Server State**: Use TanStack Query for any future API integrations.
- **Local State**: Use standard `useState` or `useReducer` for component-specific logic.

### 4. Forms & Validation
- **Validation**: Use `zod` to define schemas for all forms.
- **Form Handling**: Use `react-hook-form` with the `@hookform/resolvers/zod` for consistent form behavior.

### 5. Navigation
- **Routing**: All routes must be defined in `src/App.tsx`.
- **Links**: Use the `NavLink` component from `src/components/NavLink.tsx` for sidebar/navigation items to handle active states correctly.

### 6. Feedback & Notifications
- **Toasts**: Use `sonner` for all user notifications (success, error, info).
- **Loading States**: Provide visual feedback (skeletons or spinners) during asynchronous operations.

### 7. Code Quality
- **TypeScript**: Avoid using `any`. Define proper interfaces in `src/types/mecanicaflow.ts`.
- **Error Handling**: Let errors bubble up unless a specific recovery UI is needed.