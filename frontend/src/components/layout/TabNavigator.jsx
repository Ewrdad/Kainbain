import React from 'react';
import { useKainBain } from '../../context/KainBainContext';
import { InfoTooltip } from '../common/InfoTooltip';

/***
 * MARK: TabNavigator
 * @description Compact primary navigation for the orchestrator cockpit.
 * Switches between master Orchestrator Kanban workspace, Files & Repo, and Settings views.
 * @example <TabNavigator />
 ***/
const TABS = [
  {
    id: 'orchestrator',
    label: 'Orchestrator',
    icon: '🎛️',
    keyHint: '1',
    desc: 'Master Kanban board pipeline with in-column stage settings, drag-and-drop, and live activity stream.',
    behindTheScenes:
      'Tracks active tasks across stages, auto-executes AI workers, and manages human review gates.',
  },
  {
    id: 'explorer',
    label: 'Files & Repo',
    icon: '📁',
    keyHint: '2',
    desc: 'Sandboxed file and document explorer with Markdown and code preview.',
    behindTheScenes:
      'Reads project filesystem and links to notes and the git remote.',
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: '⚙️',
    keyHint: '3',
    desc: 'Project configuration (including the separate docs repo — stealth mode), named workflow manager, and skills customization.',
    behindTheScenes:
      'Persists configurations to ~/.kainbain/ and manages automated health-gated deploys. The separate docs repo (stealth mode) lives here under Files & Repos.',
  },
  {
    id: 'retrospective',
    label: 'Retrospective',
    icon: '🔍',
    keyHint: 'R',
    desc: 'Cross-task retrospective: review recent task histories, spot failure and efficiency patterns, and turn insights into new tickets.',
    behindTheScenes:
      'Reads duration-enriched task summaries and runs stateless chat turns through the harness registry.',
  },
];

export { TABS };

export function TabNavigator() {
  const { view, setView } = useKainBain();
  const isOrchestratorActive = view === 'orchestrator' || view === 'tasks';

  // Wraps below sm (with the header tab row) so no labelled tab can be
  // clipped off-screen at phone widths; single shrink-0 line from sm.
  return (
    <nav className="flex flex-wrap sm:flex-nowrap items-center gap-0.5 sm:gap-1 sm:shrink-0 min-w-0" aria-label="Primary navigation">
      {TABS.map((tab) => {
        const isActive = tab.id === 'orchestrator' ? isOrchestratorActive : view === tab.id;

        return (
          <InfoTooltip
            key={tab.id}
            title={`${tab.label} Workspace`}
            description={tab.desc}
            behindTheScenes={tab.behindTheScenes}
            shortcut={tab.keyHint}
            position="bottom"
          >
            <button
              type="button"
              aria-label={tab.label}
              onClick={() => setView?.(tab.id)}
              className={`px-1.5 lg:px-3 py-1.5 min-h-[44px] min-w-[44px] justify-center text-xs font-bold uppercase tracking-wider rounded-sm transition-all flex items-center gap-1 lg:gap-1.5 cursor-pointer select-none whitespace-nowrap ${
                isActive
                  ? 'bg-primary text-on-primary font-bold shadow-sm'
                  : 'text-text-muted hover:text-on-surface hover:bg-surface-container-high'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span aria-hidden="true" className="text-xs">
                {tab.icon}
              </span>
              {/* Labels are always visible at every width: responsively
                  hiding them (xl, then lg) left the Settings tab a bare
                  gear icon below the breakpoint and the word "Settings"
                  appeared nowhere in the header ("Cant see settings in
                  the Ui", still reported at 900px windows). The tab row
                  scrolls horizontally on phones, so labelled tabs stay
                  reachable without hiding the words. */}
              <span>{tab.label}</span>
            </button>
          </InfoTooltip>
        );
      })}
    </nav>
  );
}

export default TabNavigator;
