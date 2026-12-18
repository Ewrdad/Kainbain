import React from 'react';
import { expect, test, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithKainBain } from '../../testUtils';
import { TabNavigator, TABS } from './TabNavigator';
import '@testing-library/jest-dom';

/**
 * MARK: TabNavigator tests
 * @description Verifies the primary tab navigation stays project-scoped:
 *   only Orchestrator / Files & Repo / Settings / Retrospective tabs, no
 *   platform Docs tab (Docs lives in the header System Menu).
 */
test('renders only project-scoped tabs and no Docs tab (#platform-docs)', () => {
  renderWithKainBain(<TabNavigator />, { view: 'orchestrator' });
  expect(screen.getByText('Orchestrator')).toBeInTheDocument();
  expect(screen.getByText('Files & Repo')).toBeInTheDocument();
  expect(screen.getByText('Settings')).toBeInTheDocument();
  expect(screen.getByText('Retrospective')).toBeInTheDocument();
  expect(screen.queryByText('Docs')).not.toBeInTheDocument();
  expect(screen.queryByText('Monitor')).not.toBeInTheDocument();
  expect(screen.queryByText('Observability')).not.toBeInTheDocument();
  expect(TABS.map((t) => t.id)).toEqual(['orchestrator', 'explorer', 'settings', 'retrospective']);
});

test('marks the active tab with aria-current', () => {
  renderWithKainBain(<TabNavigator />, { view: 'settings' });
  expect(screen.getByText('Settings').closest('button')).toHaveAttribute('aria-current', 'page');
  expect(screen.getByText('Orchestrator').closest('button')).not.toHaveAttribute('aria-current');
});

test('tab buttons are named and their labels are visible at every width', () => {
  // "Cant see settings in the Ui" (repeated after the lg fix): at 900px and
  // 390px the Settings tab still rendered as a bare gear icon — the word
  // Settings appeared nowhere in the header, and display:none also stripped
  // the accessible name. Labels must never be responsively hidden at any
  // width (the tab row scrolls horizontally on phones, so labelled tabs
  // stay reachable), and every button carries an aria-label.
  renderWithKainBain(<TabNavigator />, { view: 'orchestrator' });
  for (const tab of TABS) {
    const button = screen.getByRole('button', { name: tab.label });
    expect(button).toHaveAttribute('aria-label', tab.label);
    const label = screen.getByText(tab.label);
    expect(label.className).not.toContain('hidden');
    expect(label.className).not.toContain('lg:inline');
    expect(label.className).not.toContain('xl:inline');
  }
});

test('clicking a tab calls setView with its id', () => {
  const setView = vi.fn();
  renderWithKainBain(<TabNavigator />, { view: 'orchestrator', setView });
  fireEvent.click(screen.getByText('Files & Repo'));
  expect(setView).toHaveBeenCalledWith('explorer');
  fireEvent.click(screen.getByText('Settings'));
  expect(setView).toHaveBeenCalledWith('settings');
  expect(setView).not.toHaveBeenCalledWith('docs');
});
