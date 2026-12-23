import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ContentCard } from '@/components/ContentCard';

describe('ContentCard', () => {
  it('renders title, tier badge, and release year', () => {
    render(
      <ContentCard
        item={{
          id: '1',
          title: 'Neon Horizon',
          slug: 'neon-horizon',
          type: 'MOVIE',
          releaseYear: 2025,
          maturityRating: 'PG-13',
          durationSeconds: 7200,
          requiredTier: 'PREMIUM',
          reasons: ['Matches your genres: Sci-Fi'],
        }}
      />
    );

    expect(screen.getByText('Neon Horizon')).toBeInTheDocument();
    expect(screen.getByText('PREMIUM')).toBeInTheDocument();
    expect(screen.getByText('2025')).toBeInTheDocument();
    expect(screen.getByText('Matches your genres: Sci-Fi')).toBeInTheDocument();
  });
});
