import { PROJECTS_PATH } from '@/app/routes';
import { runsApi, type RunsApi } from '@/services/runsApi';
import { CalibrationStore } from './CalibrationStore';
import { HistoryStore } from './HistoryStore';
import { MeasurementStore } from './MeasurementStore';
import { ModelStore } from './ModelStore';
import { NewProjectFormStore } from './NewProjectFormStore';
import { ProjectsListStore } from './ProjectsListStore';
import { ProjectStore } from './ProjectStore';
import { SelectionStore } from './SelectionStore';
import { UIStore } from './UIStore';
import { ViewerStore } from './ViewerStore';
import { WorkspaceStore } from './WorkspaceStore';

export interface RootStoreOptions {
  api?: RunsApi;
  /** Route the project list lives at; projects open underneath it. */
  projectsPath?: string;
  /** Static data: projects cannot be created. */
  isTestData?: boolean;
}

export class RootStore {
  readonly api: RunsApi;
  readonly projectsPath: string;
  readonly isTestData: boolean;

  constructor({ api = runsApi, projectsPath = PROJECTS_PATH, isTestData = false }: RootStoreOptions = {}) {
    this.api = api;
    this.projectsPath = projectsPath;
    this.isTestData = isTestData;
  }

  readonly ui = new UIStore();
  readonly history = new HistoryStore();
  readonly projects = new ProjectsListStore(this);
  readonly newProject = new NewProjectFormStore(this);
  readonly project = new ProjectStore(this);
  readonly model = new ModelStore();
  readonly workspace = new WorkspaceStore(this);
  readonly calibration = new CalibrationStore(this);
  readonly measurements = new MeasurementStore(this);
  readonly viewer = new ViewerStore(this);
  readonly selection = new SelectionStore(this);
}
