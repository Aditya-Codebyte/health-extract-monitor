# Health Monitor Repo

## Project Overview

The **Health Monitor Repo** is a modern web application designed to manage, monitor, and display health-related data, such as patient information, test reports, and user authentication. Built with React, TypeScript, Vite, and Tailwind CSS, the project leverages a modular architecture for scalability and maintainability. The application is structured to support robust user authentication, dynamic report management, and a responsive user interface.

## Features

- **User Authentication**: Secure login and signup flows with protected routes.
- **Patient Management**: Add, view, and manage patient details.
- **Test Reports**: Upload, view, and manage health test reports.
- **Responsive UI**: Mobile-friendly design using Tailwind CSS.
- **Reusable Components**: Modular UI components for forms, dialogs, tables, and more.
- **State Management**: React Query for efficient data fetching and caching.
- **Form Validation**: Custom hooks and validation utilities for robust forms.

## Technology Stack

- **Frontend Framework**: React (with TypeScript)
- **Build Tool**: Vite
- **Styling**: Tailwind CSS, PostCSS
- **State/Data Management**: React Query
- **Linting**: ESLint
- **Package Manager**: Bun

## Project File Structure

```
Health-Monitor-Repo/
│   .env
│   .gitignore
│   bun.lockb
│   components.json
│   eslint.config.js
│   index.html
│   package.json
│   postcss.config.js
│   README.md
│   tailwind.config.ts
│   tsconfig.app.json
│   tsconfig.json
│   tsconfig.node.json
│   vite.config.ts
│
├── public/
│   ├── robots.txt
│   └── test-reports/
│
├── src/
│   │   App.css
│   │   App.tsx
│   │   index.css
│   │   main.tsx
│   │   vite-env.d.ts
│   │
│   ├── components/
│   │   ├── AuthLayout.tsx
│   │   ├── FormField.tsx
│   │   ├── NavLink.tsx
│   │   ├── ProtectedRoute.tsx
│   │   ├── TestLoginModal.tsx
│   │   ├── TestReportsDialog.tsx
│   │   └── ui/
│   │       ├── button.tsx
│   │       ├── card.tsx
│   │       ├── dialog.tsx
│   │       ├── input.tsx
│   │       ├── label.tsx
│   │       ├── select.tsx
│   │       ├── sonner.tsx
│   │       ├── table.tsx
│   │       ├── textarea.tsx
│   │       ├── toast.tsx
│   │       ├── toaster.tsx
│   │       ├── tooltip.tsx
│   │       └── use-toast.ts
│   │
│   ├── hooks/
│   │   ├── use-mobile.tsx
│   │   ├── use-toast.ts
│   │   ├── useAuth.tsx
│   │   ├── useExtraInfo.ts
│   │   ├── useFormValidation.ts
│   │   ├── usePatient.ts
│   │   ├── useReport.ts
│   │   ├── useReports.ts
│   │   └── useTestResults.ts
│   │
│   ├── lib/
│   │   ├── queryClient.ts
│   │   ├── queryKeys.ts
│   │   ├── utils.ts
│   │   └── validations.ts
│   │
│   ├── pages/
│   │   ├── Home.tsx
│   │   ├── Index.tsx
│   │   ├── Login.tsx
│   │   ├── NotFound.tsx
│   │   ├── Processing.tsx
│   │   ├── ReportDetails.tsx
│   │   └── Signup.tsx
│   │
│   └── types/
│       ├── extraInfo.ts
│       ├── patient.ts
│       ├── report.ts
│       ├── reportList.ts
│       └── testResult.ts
```

### Key Directories and Files

- **public/**: Static assets and test report files.
- **src/components/**: Reusable React components and UI primitives.
- **src/hooks/**: Custom React hooks for business logic and state management.
- **src/lib/**: Utility functions, query clients, and validation logic.
- **src/pages/**: Page-level components for routing.
- **src/types/**: TypeScript type definitions for data models.
- **index.html**: Main HTML entry point.
- **vite.config.ts**: Vite configuration.
- **tailwind.config.ts**: Tailwind CSS configuration.
- **package.json**: Project dependencies and scripts.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (recommended v18+)
- [Bun](https://bun.sh/) (for package management)

### Installation

1. **Clone the repository:**
	```sh
	git clone <repo-url>
	cd Health-Monitor-Repo
	```
2. **Install dependencies:**
	```sh
	bun install
	```

### Running the Application

To start the development server:

```sh
bun run dev
```

This will launch the app at [http://localhost:5173](http://localhost:5173) (default Vite port).

### Building for Production

To build the app for production:

```sh
bun run build
```

The output will be in the `dist/` directory.

### Linting

To run ESLint:

```sh
bun run lint
```

## Development Process

1. **Component-Driven Development:**
	- Build UI using reusable components in `src/components/` and `src/components/ui/`.
2. **Hooks for Logic:**
	- Encapsulate business logic and state in custom hooks under `src/hooks/`.
3. **Type Safety:**
	- Use TypeScript types from `src/types/` for all data models and API responses.
4. **API/Data Fetching:**
	- Use React Query (`src/lib/queryClient.ts`) for data fetching and caching.
5. **Styling:**
	- Use Tailwind CSS utility classes for rapid UI development.
6. **Validation:**
	- Use validation utilities in `src/lib/validations.ts` and hooks for form validation.

## Environment Variables

Configure environment variables in the `.env` file at the project root as needed for API endpoints and secrets.

## Contributing

1. Fork the repository.
2. Create a new branch for your feature or bugfix.
3. Commit your changes with clear messages.
4. Open a pull request describing your changes.

## License

This project is licensed under the MIT License.

---

For any questions or support, please contact the project maintainer.
