/**
 * Simple hello function for testing npm publishing
 */
export function hello(): void {
  console.log('hello');
}

/**
 * Returns a greeting message
 */
export function getGreeting(name?: string): string {
  return name ? `Hello, ${name}!` : 'Hello!';
}

// Network Stack
export { NetworkStack } from './lib/network-stack';
export type { NetworkStackProps } from './lib/network-stack';

