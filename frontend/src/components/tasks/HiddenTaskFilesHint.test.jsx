import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HiddenTaskFilesHint } from './HiddenTaskFilesHint';

/***
 * MARK: HiddenTaskFilesHint tests
 * @description Verifies the docs-only review hint line: it names the hidden
 *   count, points at the Reports tab only when one exists, and renders
 *   nothing when there is nothing hidden (failing safe on bad counts).
 ***/
describe('HiddenTaskFilesHint', () => {
  test('points at the Reports tab when one exists', () => {
    render(<HiddenTaskFilesHint hiddenTaskFilesCount={2} reportsTabExists />);
    expect(screen.getByTestId('filtered-task-files-hint')).toHaveTextContent(
      '2 task file(s) hidden from this view — see the Reports tab.',
    );
  });

  test('omits the Reports pointer when no Reports tab exists', () => {
    render(<HiddenTaskFilesHint hiddenTaskFilesCount={3} reportsTabExists={false} />);
    expect(screen.getByTestId('filtered-task-files-hint')).toHaveTextContent(
      '3 task file(s) hidden from this view.',
    );
    expect(screen.queryByText(/Reports tab/)).toBeNull();
  });

  test('renders nothing when the count is not positive', () => {
    const { rerender } = render(<HiddenTaskFilesHint hiddenTaskFilesCount={0} />);
    expect(screen.queryByTestId('filtered-task-files-hint')).toBeNull();
    rerender(<HiddenTaskFilesHint hiddenTaskFilesCount={-1} />);
    expect(screen.queryByTestId('filtered-task-files-hint')).toBeNull();
    rerender(<HiddenTaskFilesHint hiddenTaskFilesCount={Number.NaN} />);
    expect(screen.queryByTestId('filtered-task-files-hint')).toBeNull();
  });
});
