import { describe, expect, it } from 'vitest';
import { locationTags } from './locationTags';

const names = {
  US: 'United States',
  'US-LA': 'Louisiana',
  'US-CA': 'California',
  'US-NY': 'New York',
};

describe('locationTags', () => {
  it('includes book regions when a country is selected', () => {
    expect(locationTags('US', names, ['US', 'US-LA'])).toEqual(['United States', 'Louisiana']);
  });

  it('sorts multiple regions alphabetically', () => {
    expect(locationTags('US', names, ['US', 'US-CA', 'US-NY'])).toEqual([
      'United States',
      'California',
      'New York',
    ]);
  });

  it('keeps state selection tags unchanged', () => {
    expect(locationTags('US-LA', names, ['US', 'US-LA'])).toEqual(['United States', 'Louisiana']);
  });
});