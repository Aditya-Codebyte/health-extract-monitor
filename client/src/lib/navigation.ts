/**
 * Get the app's base URL path
 * Must match the basename in App.tsx and base in vite.config.ts
 */
export const getBasePath = (): string => {
  return '/health-report-extractor/';
};

/**
 * Navigate to a path within the app, respecting the base path
 * @param path - The path to navigate to (e.g., '/login', '/home')
 */
export const navigateToPath = (path: string): void => {
  window.location.href = `${getBasePath()}${path}`;
};
