import * as matchers from '@testing-library/jest-dom/matchers';

// Registers toBeInTheDocument, toHaveFocus, toHaveTextContent, ... on vitest's expect.
expect.extend(matchers);
