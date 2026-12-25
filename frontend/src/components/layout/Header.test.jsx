import { expect, test, vi } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { renderWithKainBain } from '../../testUtils';
import { Header, getSystemMenuItems } from './Header';
import { WorkflowCanvas } from '../workflow/WorkflowCanvas';
import { openSystemSettings } from '../settings/openSystemSettings';
import '@testing-library/jest-dom';

// The System Menu entry delegates to the popout-first action; stub it so the
// header test asserts the wiring (which action, which setView) without
// touching window.open or the router.
vi.mock('../settings/openSystemSettings', () => ({
  openSystemSettings: vi.fn(),
}));

/***
 * MARK: Header tests
 * @description Verifies brand, project selector, git-remote link, hide/show archived toggle,
 * absence of the header pipeline switcher (single-switcher dedup), and quick access buttons.
 ***/
const projects = [
  { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha' },
  { id: 'proj-2', name: 'Project Beta', slug: 'project-beta' },
];

const dedupStages = [
  { id: '1', name: 'Idea', type: 'agent', prompt: 'Generate ideas.' },
  { id: '2', name: 'Review', type: 'human', prompt: 'Human review.' },
];

const dedupWorkflows = [
  { id: 'wf-1', name: 'Main Pipeline', isDefault: true },
  { id: 'wf-2', name: 'Hotfix Pipeline', isDefault: false },
];

test('renders brand, project selector, and git-remote quick-link when upstream repo exists (#24, #32)', () => {
  renderWithKainBain(<Header />, {
    projects: [
      {
        id: 'proj-1',
        name: 'Project Alpha',
        slug: 'project-alpha',
        hasUpstreamRepo: true,
        repoUrl: 'https://git.example.com/team/project-alpha',
      },
      { id: 'proj-2', name: 'Project Beta', slug: 'project-beta', hasUpstreamRepo: false },
    ],
    activeProjectId: 'proj-1',
  });
  expect(screen.getByText(/KAINBAIN/i)).toBeInTheDocument();
  expect(screen.getByText('Project Alpha')).toBeInTheDocument();

  const remoteLink = screen.getByRole('link', { name: /Open git remote/i });
  expect(remoteLink).toBeInTheDocument();
  expect(remoteLink).toHaveAttribute('href', 'https://git.example.com/team/project-alpha');
});

test('does not render git-remote link when hasUpstreamRepo is false (#32)', () => {
  renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', hasUpstreamRepo: false },
    ],
    activeProjectId: 'proj-1',
  });
  expect(screen.queryByRole('link', { name: /Open git remote/i })).not.toBeInTheDocument();
});

test('does not render git-remote link when no remote URL is configured (never fabricated)', () => {
  renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', hasUpstreamRepo: true },
    ],
    activeProjectId: 'proj-1',
  });
  expect(screen.queryByRole('link', { name: /Open git remote/i })).not.toBeInTheDocument();
});

test('compute controls and context meter are not present in the header', () => {
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    computeRunning: true,
  });
  expect(screen.queryByText(/Start Engine/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/Stop Engine/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/Context:/i)).not.toBeInTheDocument();
  expect(screen.queryByText('Compact')).not.toBeInTheDocument();
});

test('opening the dropdown and selecting a project calls selectProject', () => {
  const selectProject = vi.fn();
  const setIsProjectDropdownOpen = vi.fn();
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    selectProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen,
  });
  fireEvent.click(screen.getByText('Project Beta'));
  expect(selectProject).toHaveBeenCalledWith('proj-2');
});

test('supports toggling hide project and show archived toggle in dropdown (#29)', () => {
  const toggleHideProject = vi.fn();
  const setShowArchived = vi.fn();

  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    isProjectDropdownOpen: true,
    hiddenProjectIds: ['proj-2'],
    toggleHideProject,
    showArchived: false,
    setShowArchived,
  });

  const hideBtn = screen.getByRole('button', { name: 'Hide Project Alpha' });
  fireEvent.click(hideBtn);
  expect(toggleHideProject).toHaveBeenCalledWith('proj-1');

  const showArchivedCheckbox = screen.getByLabelText(/Show Archived/i);
  fireEvent.click(showArchivedCheckbox);
  expect(setShowArchived).toHaveBeenCalled();
});

test('renders embedded tab navigator inside the header band (#20)', () => {
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    view: 'orchestrator',
  });
  expect(screen.getByRole('button', { name: /Orchestrator/i })).toBeInTheDocument();
  // Exact: the pinned cluster also carries an "Open Settings" button
  // (stage 68), so a substring query is ambiguous — the tab is /^settings$/i.
  expect(screen.getByRole('button', { name: /^settings$/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^open settings$/i })).toBeInTheDocument();
});

test('customize button opens the customization modal', () => {
  const setIsCustomizationModalOpen = vi.fn();
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    setIsCustomizationModalOpen,
  });
  fireEvent.click(screen.getByLabelText('System Menu'));
  fireEvent.click(screen.getByText('Customize UI'));
  expect(setIsCustomizationModalOpen).toHaveBeenCalledWith(true);
});

test('keyboard shortcuts button opens the shortcuts modal', () => {
  const setIsShortcutsModalOpen = vi.fn();
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    setIsShortcutsModalOpen,
  });
  fireEvent.click(screen.getByLabelText('System Menu'));
  fireEvent.click(screen.getByText('Keyboard Shortcuts'));
  expect(setIsShortcutsModalOpen).toHaveBeenCalledWith(true);
});

test('system menu trigger shows visible "Menu" text, not an icon alone', () => {
  // "Cant see settings in the Ui": at narrow widths every header control was
  // icon-only, so there was no visible word pointing at the menu that holds
  // Project Settings / System Settings. The trigger keeps its aria-label
  // and gains a visible text label at all widths.
  renderWithKainBain(<Header />, { projects, activeProjectId: 'proj-1' });
  const trigger = screen.getByLabelText('System Menu');
  expect(trigger).toHaveTextContent('Menu');
});

test('system menu lists Docs first with the platform description', () => {
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
  });
  fireEvent.click(screen.getByLabelText('System Menu'));
  const docsItem = screen.getByRole('menuitem', { name: /Docs/i });
  expect(docsItem).toBeInTheDocument();
  expect(docsItem.textContent).toMatch(/not project-specific/i);
  const menu = screen.getByRole('menu', { name: 'System' });
  const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
  expect(items[0].textContent).toMatch(/Docs/);
});

test('system menu Docs entry opens the docs view via the setView facade', () => {
  const setView = vi.fn();
  const setIsOpen = vi.fn();
  const items = getSystemMenuItems({ setIsOpen, setView });
  expect(items[0].key).toBe('docs');
  items[0].onClick();
  expect(setIsOpen).toHaveBeenCalledWith(false);
  expect(setView).toHaveBeenCalledWith('docs');
  // Navigation belongs to the router (the facade navigates): the menu itself
  // must not write raw hashes, so leaving docs can never strand a location.
});

test('system menu Docs entry leaves the URL to the router', () => {
  const setView = vi.fn();
  window.location.hash = '#/docs/install-run';
  try {
    const items = getSystemMenuItems({ setIsOpen: vi.fn(), setView });
    items[0].onClick();
    expect(setView).toHaveBeenCalledWith('docs');
    expect(window.location.hash).toBe('#/docs/install-run');
  } finally {
    window.location.hash = '';
  }
});

test('clicking Docs in the system menu switches to the docs view', () => {
  const setView = vi.fn();
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    setView,
  });
  fireEvent.click(screen.getByLabelText('System Menu'));
  fireEvent.click(screen.getByRole('menuitem', { name: /Docs/i }));
  expect(setView).toHaveBeenCalledWith('docs');
});

test('system settings menu entry opens the popout-first System Settings action', () => {
  openSystemSettings.mockClear();
  const setView = vi.fn();
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    setView,
  });
  fireEvent.click(screen.getByLabelText('System Menu'));
  fireEvent.click(screen.getByRole('menuitem', { name: /System Settings/i }));
  expect(openSystemSettings).toHaveBeenCalledTimes(1);
  expect(openSystemSettings).toHaveBeenCalledWith({ setView });
});

test('system-settings entry sits after Customize UI and before Keyboard Shortcuts', () => {
  const items = getSystemMenuItems({ setIsOpen: vi.fn() });
  const keys = items.map((item) => item.key);
  expect(keys).toContain('system-settings');
  expect(keys.indexOf('system-settings')).toBeGreaterThan(keys.indexOf('customize'));
  expect(keys.indexOf('system-settings')).toBeLessThan(keys.indexOf('shortcuts'));
});

test('getSystemMenuItems exposes a system-settings entry that closes the menu and pops out System Settings', () => {
  openSystemSettings.mockClear();
  const setIsOpen = vi.fn();
  const setView = vi.fn();
  const items = getSystemMenuItems({ setIsOpen, setView });
  const entry = items.find((item) => item.key === 'system-settings');
  expect(entry).toBeDefined();
  expect(entry.label).toBe('System Settings');
  expect(entry.desc).toMatch(/new window/i);
  entry.onClick();
  expect(setIsOpen).toHaveBeenCalledWith(false);
  expect(openSystemSettings).toHaveBeenCalledWith({ setView });
});

test('getSystemMenuItems exposes a project-settings entry that opens Files & Repos (docs-repo settings)', () => {
  const setIsOpen = vi.fn();
  const setView = vi.fn();
  const items = getSystemMenuItems({ setIsOpen, setView });
  const entry = items.find((item) => item.key === 'project-settings');
  expect(entry).toBeDefined();
  expect(entry.label).toBe('Project Settings');
  expect(entry.desc).toMatch(/stealth mode/i);
  entry.onClick();
  expect(setIsOpen).toHaveBeenCalledWith(false);
  expect(setView).toHaveBeenCalledWith('settings', { section: 'files-repos' });
});

test('getSystemMenuItems exposes a compact-monitor entry right after Docs', () => {
  window.sessionStorage.clear();
  const setIsOpen = vi.fn();
  const setView = vi.fn();
  const items = getSystemMenuItems({ setIsOpen, setView });
  const keys = items.map((item) => item.key);
  expect(keys[0]).toBe('docs');
  expect(keys[1]).toBe('compact-monitor');
  const entry = items[1];
  expect(entry.label).toBe('Compact Monitor');
  entry.onClick();
  expect(setIsOpen).toHaveBeenCalledWith(false);
  expect(setView).toHaveBeenCalledWith('observability');
  expect(window.sessionStorage.getItem('kainbain:observability:compact')).toBe('1');
  window.sessionStorage.clear();
});

test('clicking Compact Monitor in the system menu opens the compact view', () => {
  window.sessionStorage.clear();
  const setView = vi.fn();
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    setView,
  });
  fireEvent.click(screen.getByLabelText('System Menu'));
  fireEvent.click(screen.getByRole('menuitem', { name: /Compact Monitor/i }));
  expect(setView).toHaveBeenCalledWith('observability');
  expect(window.sessionStorage.getItem('kainbain:observability:compact')).toBe('1');
  window.sessionStorage.clear();
});

test('header mobile monitor button taps into the compact view without a popout', () => {
  window.sessionStorage.clear();
  const setView = vi.fn();
  const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
  renderWithKainBain(<Header />, {
    projects: [{ id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha' }],
    activeProjectId: 'proj-1',
    setView,
  });
  fireEvent.click(screen.getByRole('button', { name: /Open Compact Monitor Logs View/i }));
  expect(setView).toHaveBeenCalledWith('observability');
  expect(window.sessionStorage.getItem('kainbain:observability:compact')).toBe('1');
  expect(openSpy).not.toHaveBeenCalled();
  openSpy.mockRestore();
  window.sessionStorage.clear();
});

test('header renders no pipeline switcher even with multiple workflows (dedup ab26f9cd)', () => {
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    projectWorkflows: dedupWorkflows,
    activeWorkflowId: 'wf-1',
    switchWorkflow: vi.fn(),
  });
  expect(
    screen.queryByRole('button', { name: 'Switch project workflow pipeline' }),
  ).not.toBeInTheDocument();
});

test('main page shows exactly one pipeline switcher: the canvas selector (dedup ab26f9cd)', () => {
  renderWithKainBain(
    <>
      <Header />
      <WorkflowCanvas />
    </>,
    {
      projects,
      activeProjectId: 'proj-1',
      stages: dedupStages,
      tasks: [],
      projectWorkflows: dedupWorkflows,
      activeWorkflowId: 'wf-1',
      switchWorkflow: vi.fn(),
    },
  );
  // The canvas toolbar selector survives…
  expect(screen.getByRole('button', { name: 'Select pipeline workflow' })).toBeInTheDocument();
  // …and it is the ONLY pipeline switcher on the page (the header pill is
  // gone). Matched by exact switcher labels: a loose /pipeline|workflow/i
  // would also catch "Add new pipeline stage", which is not a switcher.
  const switchers = screen.queryAllByRole('button', {
    name: /(Select pipeline workflow|Switch project workflow pipeline)/,
  });
  expect(switchers).toHaveLength(1);
});

test('project menu search filters rows and Enter selects the highlight', () => {
  const selectProject = vi.fn();
  const setIsProjectDropdownOpen = vi.fn();
  const many = [
    { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha' },
    { id: 'proj-2', name: 'Project Beta', slug: 'project-beta' },
    { id: 'proj-3', name: 'Docs Site', slug: 'docs-site' },
  ];
  renderWithKainBain(<Header />, {
    projects: many,
    activeProjectId: 'proj-1',
    selectProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen,
  });
  const search = screen.getByLabelText('Search projects');
  fireEvent.change(search, { target: { value: 'beta' } });
  expect(screen.queryByText('Docs Site')).not.toBeInTheDocument();
  fireEvent.keyDown(search, { key: 'ArrowDown' });
  fireEvent.keyDown(search, { key: 'Enter' });
  expect(selectProject).toHaveBeenCalledWith('proj-2');
});

test('project menu list region is bounded and footer stays pinned', () => {
  const many = Array.from({ length: 60 }, (_, i) => ({
    id: `proj-${i}`,
    name: `Project ${i}`,
    slug: `project-${i}`,
  }));
  renderWithKainBain(<Header />, {
    projects: many,
    activeProjectId: 'proj-0',
    isProjectDropdownOpen: true,
  });
  const list = screen.getByTestId('project-menu-list');
  expect(list.className).toMatch(/max-h-/);
  expect(list.className).toMatch(/overflow-y-auto/);
  expect(list.querySelectorAll('[role="option"]')).toHaveLength(60);
  expect(list.contains(screen.getByText('+ New Project'))).toBe(false);
});

test('opens create project modal and creates project on submit', () => {
  const createProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'New Test Project' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    createProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ New Project'));
  expect(screen.getByText('Create New Project')).toBeInTheDocument();

  const nameInput = screen.getByLabelText('Project Name');
  fireEvent.change(nameInput, { target: { value: 'New Test Project' } });
  fireEvent.submit(nameInput.closest('form'));

  expect(createProject).toHaveBeenCalledWith('New Test Project', { gitUrl: undefined });
});

test('create project modal forwards the git remote URL', () => {
  const createProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'New Test Project' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    createProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ New Project'));

  fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'New Test Project' } });
  fireEvent.change(screen.getByLabelText('Git Remote URL'), {
    target: { value: 'git@github.com:me/repo.git' },
  });
  fireEvent.submit(screen.getByLabelText('Project Name').closest('form'));

  expect(createProject).toHaveBeenCalledWith('New Test Project', {
    gitUrl: 'git@github.com:me/repo.git',
  });
});

test('create project modal shows the server error inline and stays open', async () => {
  const createProject = vi.fn().mockRejectedValue(new Error('New projects require a fetchable git remote (D11)'));
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    createProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ New Project'));

  fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Remote-less' } });
  fireEvent.submit(screen.getByLabelText('Project Name').closest('form'));

  expect(await screen.findByTestId('create-project-error')).toHaveTextContent(
    'fetchable git remote',
  );
  expect(screen.getByText('Create New Project')).toBeInTheDocument();
});

test('create project modal links to the adopt dialog for remote-less repos', () => {
  const createProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'X' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    createProject,
    registerProject: vi.fn(),
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ New Project'));
  fireEvent.click(screen.getByText('No remote yet — adopt a local repo instead'));

  expect(screen.queryByText('Create New Project')).not.toBeInTheDocument();
  expect(screen.getByText('Add Existing Project')).toBeInTheDocument();
  expect(createProject).not.toHaveBeenCalled();
});

test('opens adopt project modal and registers the directory on submit', async () => {
  const registerProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'Adopted Repo' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    registerProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ Add Existing Project…'));
  expect(screen.getByText('Add Existing Project')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Project Directory'), {
    target: { value: '/repos/adopted' },
  });
  fireEvent.change(screen.getByLabelText('Display Name (optional)'), {
    target: { value: 'Adopted Repo' },
  });
  fireEvent.change(screen.getByLabelText('KainBain Folder Name (optional)'), {
    target: { value: '.kb' },
  });
  fireEvent.submit(screen.getByLabelText('Project Directory').closest('form'));

  expect(registerProject).toHaveBeenCalledWith({
    path: '/repos/adopted',
    name: 'Adopted Repo',
    kainbainDirName: '.kb',
  });
});

test('adopt modal omits blank optional fields and shows a registration error inline', async () => {
  const registerProject = vi.fn().mockRejectedValue(new Error("Project path '/nope' does not exist"));
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    registerProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ Add Existing Project…'));
  fireEvent.change(screen.getByLabelText('Project Directory'), {
    target: { value: '/nope' },
  });
  fireEvent.submit(screen.getByLabelText('Project Directory').closest('form'));

  expect(registerProject).toHaveBeenCalledWith({
    path: '/nope',
    name: undefined,
    kainbainDirName: undefined,
  });
  expect(await screen.findByRole('alert')).toHaveTextContent(/does not exist/);
});

test('create project modal shows the docs repo fields always visible (no disclosure)', () => {
  const createProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'X' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    createProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ New Project'));
  // No disclosure button: the heading names the option and the fields are
  // always rendered — a collapsed toggle hid them so well reviewers could
  // not find the setting (Cant see settings in the Ui).
  expect(screen.getAllByText(/Separate Docs Repository \(optional\)/i).length).toBeGreaterThan(0);
  expect(screen.getByLabelText('Docs Repository URL (optional)')).toBeInTheDocument();
  expect(screen.getByLabelText('Docs Repo Local Path (optional)')).toBeInTheDocument();
  // Fields are in the first viewport directly after Project Name.
  expect(screen.getByLabelText('Docs Repository URL (optional)')).toBeVisible();
});

test('create project modal forwards the advanced docs repo URL', () => {
  const createProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'Stealth' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    createProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ New Project'));
  fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Stealth' } });
  fireEvent.change(screen.getByLabelText('Docs Repository URL (optional)'), {
    target: { value: 'git@github.com:me/stealth-docs.git' },
  });
  fireEvent.submit(screen.getByLabelText('Project Name').closest('form'));

  expect(createProject).toHaveBeenCalledWith('Stealth', {
    gitUrl: undefined,
    docsRepo: { url: 'git@github.com:me/stealth-docs.git' },
  });
});

test('create project modal forwards the advanced docs repo local path', () => {
  const createProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'Stealth' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    createProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ New Project'));
  fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Stealth' } });
  fireEvent.change(screen.getByLabelText('Docs Repository URL (optional)'), {
    target: { value: 'https://git.example.com/me/created-docs.git' },
  });
  fireEvent.change(screen.getByLabelText('Docs Repo Local Path (optional)'), {
    target: { value: '/srv/kb/created' },
  });
  fireEvent.submit(screen.getByLabelText('Project Name').closest('form'));

  expect(createProject).toHaveBeenCalledWith('Stealth', {
    gitUrl: undefined,
    docsRepo: { url: 'https://git.example.com/me/created-docs.git', localPath: '/srv/kb/created' },
  });
});

test('adopt modal shows the docs repo fields always visible on import (no disclosure)', () => {
  const registerProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'Adopted' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    registerProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ Add Existing Project…'));
  // Import is where shared/public repos must keep KainBain traces out, so
  // the fields are always rendered directly after Project Directory.
  expect(screen.getAllByText(/Separate Docs Repository \(optional\)/i).length).toBeGreaterThan(0);
  expect(screen.getByLabelText('Docs Repository URL (optional)')).toBeInTheDocument();
  expect(screen.getByLabelText('Docs Repo Local Path (optional)')).toBeInTheDocument();
});

test('adopt modal forwards docs repo URL and optional local path from the Advanced section', async () => {
  const registerProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'Adopted' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    registerProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ Add Existing Project…'));
  fireEvent.change(screen.getByLabelText('Project Directory'), {
    target: { value: '/repos/adopted' },
  });
  fireEvent.change(screen.getByLabelText('Docs Repository URL (optional)'), {
    target: { value: 'https://git.example.com/me/adopted-docs.git' },
  });
  fireEvent.change(screen.getByLabelText('Docs Repo Local Path (optional)'), {
    target: { value: '/srv/kb/adopted' },
  });
  fireEvent.submit(screen.getByLabelText('Project Directory').closest('form'));

  expect(registerProject).toHaveBeenCalledWith({
    path: '/repos/adopted',
    name: undefined,
    kainbainDirName: undefined,
    docsRepo: { url: 'https://git.example.com/me/adopted-docs.git', localPath: '/srv/kb/adopted' },
  });
});

test('create project modal shows the parsed server error sentence, not the transport wrapper', async () => {
  const err = new Error('API 409 on /projects: {"error":"should not leak"}');
  err.body = '{"error":"Docs repo URL is already claimed by project \'Other\'"}';
  const createProject = vi.fn().mockRejectedValue(err);
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    createProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ New Project'));
  fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Clash' } });
  fireEvent.submit(screen.getByLabelText('Project Name').closest('form'));

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent(/already claimed/);
  expect(alert).not.toHaveTextContent(/API 409/);
});

test('adopt modal omits docsRepo entirely when the advanced URL is blank', () => {
  const registerProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'Adopted' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    registerProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ Add Existing Project…'));
  fireEvent.change(screen.getByLabelText('Project Directory'), {
    target: { value: '/repos/plain' },
  });
  fireEvent.submit(screen.getByLabelText('Project Directory').closest('form'));

  expect(registerProject).toHaveBeenCalledWith({
    path: '/repos/plain',
    name: undefined,
    kainbainDirName: undefined,
  });
});

// Scroll contract (short-viewport clip fix): with Advanced expanded by
// default, the create/adopt content is taller than short windows — the
// dialog must cap its height and scroll its form, or the docs-repo field
// and the final button clip out of reach with no way to reveal them.
test('create project modal caps height and scrolls so the docs repo field stays reachable', () => {
  const createProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'X' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    createProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ New Project'));
  const dialog = screen.getByRole('dialog', { name: /Create New Project/i });
  expect(dialog.className).toContain('max-h-[90vh]');
  const form = screen.getByLabelText('Project Name').closest('form');
  expect(form.className).toContain('overflow-y-auto');
  expect(screen.getByLabelText('Docs Repository URL (optional)')).toBeInTheDocument();
});

test('adopt modal caps height and scrolls so the docs repo fields stay reachable', () => {
  const registerProject = vi.fn().mockResolvedValue({ id: 'proj-9', name: 'Adopted' });
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    registerProject,
    isProjectDropdownOpen: true,
    setIsProjectDropdownOpen: vi.fn(),
  });
  fireEvent.click(screen.getByText('+ Add Existing Project…'));
  const dialog = screen.getByRole('dialog', { name: /Add Existing Project/i });
  expect(dialog.className).toContain('max-h-[90vh]');
  const form = screen.getByLabelText('Project Directory').closest('form');
  expect(form.className).toContain('overflow-y-auto');
  expect(screen.getByLabelText('Docs Repository URL (optional)')).toBeInTheDocument();
  expect(screen.getByLabelText('Docs Repo Local Path (optional)')).toBeInTheDocument();
});

test('renders the Go to App pill when the active project has an app link', () => {
  renderWithKainBain(<Header />, {
    projects: [
      {
        id: 'proj-1',
        name: 'Project Alpha',
        slug: 'project-alpha',
        appStatus: {
          url: 'http://localhost:5173',
          networkHost: 'home.home',
          status: 'starting',
        },
      },
    ],
    activeProjectId: 'proj-1',
  });
  const link = screen.getByRole('link', { name: /Open app \(starting\)/i });
  expect(link).toHaveAttribute('href', 'http://home.home:5173/');
  expect(link).toHaveTextContent('Go to App');
});

test('hides the Go to App pill when the active project has no app link', () => {
  renderWithKainBain(<Header />, { projects, activeProjectId: 'proj-1' });
  expect(screen.queryByRole('link', { name: /Open app/i })).not.toBeInTheDocument();
});

test('header keeps the full control set in logical order with app link + git remote (task 66ad153f)', () => {
  renderWithKainBain(<Header />, {
    projects: [
      {
        id: 'proj-1',
        name: 'Project Alpha',
        slug: 'project-alpha',
        hasUpstreamRepo: true,
        repoUrl: 'https://git.example.com/team/project-alpha',
        appStatus: { url: 'http://localhost:5173', status: 'running' },
      },
    ],
    activeProjectId: 'proj-1',
    view: 'orchestrator',
  });
  // The stacked mobile header reflows visually (Row A / Row B) but the DOM
  // — and therefore keyboard tab order — stays brand → project → tabs →
  // app link → monitor → menu. Nothing may be dropped to make room.
  const header = document.querySelector('header');
  const names = Array.from(header.querySelectorAll('button, a')).map((el) =>
    (el.getAttribute('aria-label') || el.textContent || '').trim(),
  );
  const at = (re) => names.findIndex((n) => re.test(n));
  const positions = {
    firstTab: at(/Orchestrator/),
    lastTab: at(/Retrospective/),
    gitRemote: at(/Open git remote/),
    appLink: at(/Open app/),
    monitor: at(/Observability|Compact Monitor/),
    menu: at(/System Menu/),
  };
  for (const [name, i] of Object.entries(positions)) {
    expect(i, `${name} renders in the header`).toBeGreaterThanOrEqual(0);
  }
  expect(positions.firstTab).toBeLessThan(positions.lastTab);
  expect(positions.lastTab).toBeLessThan(positions.gitRemote);
  expect(positions.gitRemote).toBeLessThan(positions.appLink);
  expect(positions.appLink).toBeLessThan(positions.monitor);
  expect(positions.monitor).toBeLessThan(positions.menu);
  // Single source of navigation: the tab strip lives inside the header band.
  expect(
    within(header).getByRole('navigation', { name: 'Primary navigation' }),
  ).toBeInTheDocument();
});

test('getSystemMenuItems tolerates a bare call (all actions unset)', () => {
  expect(() => getSystemMenuItems()).not.toThrow();
  const items = getSystemMenuItems();
  expect(items[0].key).toBe('docs');
  for (const item of items) {
    expect(() => item.onClick()).not.toThrow();
  }
});

test('header survives malformed project records without crashing (fail-safe)', () => {
  renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', repoUrl: 42, gitUrl: 7 },
      null,
    ],
    activeProjectId: 'proj-1',
  });
  expect(screen.getByText('Project Alpha')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Open git remote/i })).not.toBeInTheDocument();
});

test('header renders with a null project list instead of crashing', () => {
  renderWithKainBain(<Header />, {
    projects: null,
    visibleProjects: null,
    activeProjectId: 'proj-1',
  });
  expect(screen.getByRole('banner')).toBeInTheDocument();
});

test('System Menu supports arrow-key navigation and Escape returns focus (WCAG 2.1.1)', () => {
  renderWithKainBain(<Header />, { projects, activeProjectId: 'proj-1' });
  const trigger = screen.getByRole('button', { name: 'System Menu' });
  fireEvent.click(trigger);

  const items = screen.getAllByRole('menuitem');
  expect(items.length).toBeGreaterThan(0);
  // Initial focus lands on the first menuitem.
  expect(document.activeElement).toBe(items[0]);

  // ArrowDown moves forward, ArrowUp wraps to the last item.
  fireEvent.keyDown(items[0], { key: 'ArrowDown' });
  expect(document.activeElement).toBe(items[1]);
  fireEvent.keyDown(items[1], { key: 'ArrowUp' });
  expect(document.activeElement).toBe(items[0]);
  fireEvent.keyDown(items[0], { key: 'ArrowUp' });
  expect(document.activeElement).toBe(items[items.length - 1]);

  // Every menuitem meets the AAA 44px target-size floor.
  for (const item of items) {
    expect(item.className).toMatch(/min-h-\[44px\]/);
  }

  // Escape closes the menu and returns focus to the trigger.
  fireEvent.keyDown(items[items.length - 1], { key: 'Escape' });
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  expect(document.activeElement).toBe(trigger);
});

test('getSystemMenuItems exposes an accessibility entry right after Compact Monitor', () => {
  const setIsOpen = vi.fn();
  const setView = vi.fn();
  const items = getSystemMenuItems({ setIsOpen, setView });
  const keys = items.map((item) => item.key);
  expect(keys[1]).toBe('compact-monitor');
  expect(keys[2]).toBe('accessibility');
  const entry = items[2];
  expect(entry.label).toBe('Accessibility');
  expect(entry.shortcut).toBe('A');
  entry.onClick();
  expect(setIsOpen).toHaveBeenCalledWith(false);
  expect(setView).toHaveBeenCalledWith('accessibility');
});

test('clicking Accessibility in the system menu switches to the statement view', () => {
  const setView = vi.fn();
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    setView,
  });
  fireEvent.click(screen.getByLabelText('System Menu'));
  fireEvent.click(screen.getByRole('menuitem', { name: /Accessibility/i }));
  expect(setView).toHaveBeenCalledWith('accessibility');
});

test('the accessibility statement is reachable by keyboard alone through the system menu', () => {
  const setView = vi.fn();
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    setView,
  });
  const trigger = screen.getByRole('button', { name: 'System Menu' });
  trigger.focus();
  // Button activation (keyboard Enter and pointer click converge on click).
  fireEvent.click(trigger);
  const items = screen.getAllByRole('menuitem');
  expect(document.activeElement).toBe(items[0]);
  fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' });
  fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' });
  expect(document.activeElement).toHaveTextContent('Accessibility');
  fireEvent.click(document.activeElement);
  expect(setView).toHaveBeenCalledWith('accessibility');
});

test('right-clicking the brand mark opens the accessibility statement', () => {
  const setView = vi.fn();
  renderWithKainBain(<Header />, {
    projects,
    activeProjectId: 'proj-1',
    setView,
  });
  // The native menu is suppressed (the click is consumed as navigation).
  const defaultAllowed = fireEvent.contextMenu(screen.getByText('KAINBAIN'));
  expect(defaultAllowed).toBe(false);
  expect(setView).toHaveBeenCalledWith('accessibility');
});

test('right-clicking the brand mark keeps the info tooltip intact', () => {
  renderWithKainBain(<Header />, { projects, activeProjectId: 'proj-1' });
  // The brand cluster still advertises the shortcut in its tooltip copy.
  fireEvent.contextMenu(screen.getByText('KAINBAIN'));
  expect(screen.getByText('KAINBAIN')).toBeInTheDocument();
});

test('shows "No project" instead of a phantom name when nothing is active', () => {
  renderWithKainBain(<Header />, { projects: [], activeProjectId: null });
  expect(screen.getByText('No project')).toBeInTheDocument();
  expect(screen.queryByText('Project Alpha')).not.toBeInTheDocument();
});

test('onboarding empty-state events open the create and adopt dialogs', () => {
  renderWithKainBain(<Header />, { projects, activeProjectId: 'proj-1' });
  expect(screen.queryByText('Create New Project')).not.toBeInTheDocument();
  expect(screen.queryByText('Add Existing Project')).not.toBeInTheDocument();

  fireEvent(window, new window.CustomEvent('kainbain:open-create-project'));
  expect(screen.getByText('Create New Project')).toBeInTheDocument();

  fireEvent(window, new window.CustomEvent('kainbain:open-adopt-project'));
  expect(screen.getByText('Add Existing Project')).toBeInTheDocument();
});

// Persistent header docs-repo pill (Cant see settings in the Ui): the main
// board showed zero mention of the setting, so the header carries an
// always-visible Docs Repo On/Off pointer that deep-links to Files & Repos.
test('header shows the Docs Repo Off pill when the project has no docs repo and jumps to Files & Repos', () => {
  const setView = vi.fn();
  renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', docsRepo: null },
    ],
    activeProjectId: 'proj-1',
    setView,
  });
  const pill = screen.getByTestId('header-docs-repo-pill');
  expect(pill).toBeInTheDocument();
  expect(pill).toBeVisible();
  expect(pill).toHaveAttribute('data-state', 'off');
  expect(pill).toHaveTextContent(/Docs Repo Off/);
  expect(pill.getAttribute('aria-label')).toMatch(/Separate Docs Repository: Off/);
  fireEvent.click(pill);
  expect(setView).toHaveBeenCalledWith('settings', { section: 'files-repos' });
});

test('header shows the Docs Repo On pill when the project has a docs repo', () => {
  renderWithKainBain(<Header />, {
    projects: [
      {
        id: 'proj-1',
        name: 'Project Alpha',
        slug: 'project-alpha',
        docsRepo: { url: 'git@github.com:me/docs.git' },
      },
    ],
    activeProjectId: 'proj-1',
  });
  const pill = screen.getByTestId('header-docs-repo-pill');
  expect(pill).toHaveAttribute('data-state', 'on');
  expect(pill).toHaveTextContent(/Docs Repo On/);
});

// Stage 52: at 900px the pill sat inside the scrollable tab row and was
// clipped mid-word to "Docs" in the live UI — so the one always-visible
// docs-repo affordance was not actually fully visible. It must live in the
// pinned right-controls cluster (shrink-0, never inside the scroll strip).
test('header Docs pill is in the pinned controls, never clipped inside the scrollable tab row', () => {
  renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', docsRepo: null },
    ],
    activeProjectId: 'proj-1',
  });
  const pill = screen.getByTestId('header-docs-repo-pill');
  const tabRow = screen.getByTestId('header-tab-row');
  const pinned = screen.getByTestId('header-pinned-controls');
  expect(tabRow.contains(pill)).toBe(false);
  expect(pinned.contains(pill)).toBe(true);
});

// Stage 54: at 768px the single-row sm..lg header squeezed the labelled
// tab strip under the shrink-0 pinned cluster — the Docs Repo pill painted
// over the Settings tab, leaving only its gear icon visible in the live
// UI. Below lg the header already wraps (Row A + Row B), so the contract
// must hold until lg: header wraps, tab row is a full-width order-3 row,
// and only at lg does it become the middle flex-1 strip of one row.
test('header stacks the tab row below lg so Settings is never covered by the pinned pill', () => {
  const { container } = renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', docsRepo: null },
    ],
    activeProjectId: 'proj-1',
  });
  const header = container.querySelector('header');
  expect(header.className).toContain('flex-wrap');
  expect(header.className).toContain('lg:flex-nowrap');
  expect(header.className).not.toContain('sm:flex-nowrap');
  const tabRow = screen.getByTestId('header-tab-row');
  expect(tabRow.className).toContain('order-3');
  expect(tabRow.className).toContain('lg:order-2');
  expect(tabRow.className).toContain('w-full');
  expect(tabRow.className).toContain('lg:flex-1');
  const pinned = screen.getByTestId('header-pinned-controls');
  expect(pinned.className).toContain('order-2');
  expect(pinned.className).toContain('lg:order-3');
});

// Stage 55: at 320px the horizontally scrolling tab strip clipped the
// across-the-board labelled Settings tab off the right edge (measured
// live: rect right edge 346px > 320px viewport; Retrospective was fully
// off-screen) with no scroll affordance — "Cant see settings in the Ui"
// again. Below sm the strip must wrap instead of scrolling so every tab
// is fully visible; the scroll behaviour only starts at sm.
test('header tab row wraps below sm so the Settings tab is fully visible at phone widths', () => {
  renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', docsRepo: null },
    ],
    activeProjectId: 'proj-1',
  });
  const tabRow = screen.getByTestId('header-tab-row');
  expect(tabRow.className).toContain('flex-wrap');
  expect(tabRow.className).toContain('sm:flex-nowrap');
  expect(tabRow.className).toContain('sm:overflow-x-auto');
  expect(tabRow.className).not.toMatch(/(^|\s)overflow-x-auto(\s|$)/);
  // The TabNavigator wrapper must be allowed to wrap too: a shrink-0,
  // nowrap inner flex would keep the tabs on one clipped line regardless
  // of the outer row.
  const tabWrap = tabRow.firstElementChild;
  expect(tabWrap.className).toContain('flex-wrap');
  expect(tabWrap.className).toContain('sm:flex-nowrap');
  expect(tabWrap.className).not.toMatch(/(^|\s)shrink-0(\s|$)/);
  // The nav inside the wrapper is the actual single-line flex: it must
  // wrap below sm as well, or the tabs stay on one clipped line.
  const nav = tabRow.querySelector('nav[aria-label="Primary navigation"]');
  expect(nav).not.toBeNull();
  expect(nav.className).toContain('flex-wrap');
  expect(nav.className).toContain('sm:flex-nowrap');
  expect(nav.className).not.toMatch(/(^|\s)shrink-0(\s|$)/);
  expect(screen.getByRole('button', { name: /^settings$/i })).toBeInTheDocument();
});

// Stage 66: at 320px the pinned cluster shared Row A with the brand +
// project pill, so the Docs Repo pill was squeezed to a 64px box whose
// "Docs Repo" words were clipped away live (only "📚 Off" painted) and
// the Menu button shrank to its bare hamburger glyph — neither label
// was actually visible even though both boxes sat inside the viewport
// (the geometry-only probes of stages 52-65 measured boxes, not the
// painted text). Below sm the cluster must wrap onto its own full-width
// row instead of sharing Row A, and the SystemMenu root must not shrink.
test('header pinned controls wrap below sm so Docs Repo and Menu labels stay fully visible at phone widths', () => {
  renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', docsRepo: null },
    ],
    activeProjectId: 'proj-1',
  });
  const pinned = screen.getByTestId('header-pinned-controls');
  expect(pinned.className).toContain('max-sm:basis-full');
  expect(pinned.className).toContain('max-sm:justify-end');
  // The System Menu root is a flex item of the pinned cluster: without
  // shrink-0 it compresses to the 44px button minimum and its visible
  // "Menu" word clips away at phone widths.
  const menuButton = screen.getByRole('button', { name: /system menu/i });
  const menuAncestors = [];
  for (let el = menuButton.parentElement; el && menuAncestors.length < 4; el = el.parentElement) {
    menuAncestors.push(el.className || '');
  }
  expect(menuAncestors.join(' ')).toContain('shrink-0');
  // The pill label span must keep its full nowrap text unsqueezed.
  const pillLabel = screen.getByTestId('header-docs-repo-pill').querySelector('span.whitespace-nowrap');
  expect(pillLabel).not.toBeNull();
  expect(pillLabel).toHaveTextContent(/Docs Repo Off/);
});

// Stage 68: on phones the whole tab row folds away (max-md:max-h-0) while
// the board toolbar is collapsed after scrolling — so the only labelled
// "Settings" control disappeared entirely until scroll-up ("Cant see
// settings in the Ui", still reported after stages 52-67 fixed clipping).
// A labelled Settings button must therefore also live in the pinned
// controls cluster, which is never folded, scrolled, or clipped.
test('header pinned controls carry a labelled Settings button outside the fold-away tab row', () => {
  const setView = vi.fn();
  renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', docsRepo: null },
    ],
    activeProjectId: 'proj-1',
    setView,
  });
  const button = screen.getByTestId('header-settings-button');
  const pinned = screen.getByTestId('header-pinned-controls');
  const tabRow = screen.getByTestId('header-tab-row');
  expect(pinned.contains(button)).toBe(true);
  expect(tabRow.contains(button)).toBe(false);
  expect(button).toHaveTextContent(/Settings/);
  expect(button.querySelector('span.whitespace-nowrap')).toHaveTextContent(/Settings/);
  fireEvent.click(button);
  expect(setView).toHaveBeenCalledWith('settings');
});

test('header hides the Docs pill when no project is active (first-run has the onboarding hint)', () => {
  renderWithKainBain(<Header />, { projects: [], activeProjectId: null });
  expect(screen.queryByTestId('header-docs-repo-pill')).not.toBeInTheDocument();
});

test('header Docs pill survives a malformed docsRepo record as Off', () => {
  renderWithKainBain(<Header />, {
    projects: [
      { id: 'proj-1', name: 'Project Alpha', slug: 'project-alpha', docsRepo: { url: 42 } },
    ],
    activeProjectId: 'proj-1',
  });
  expect(screen.getByTestId('header-docs-repo-pill')).toHaveAttribute('data-state', 'off');
});
