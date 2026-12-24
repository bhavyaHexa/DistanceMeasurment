import { makeAutoObservable, observableShallow, runInAction } from 'mobx';
import { errorMessage } from '@/services/http';
import type { RunStatus, RunSummary } from '@/types/api';
import type { RootStore } from './RootStore';

const PAGE_SIZE = 20;
const API_PAGE_SIZE = 100;
const SEARCH_DEBOUNCE_MS = 300;
export const LISTED_STATUSES: readonly RunStatus[] = [
  'created',
  'queued',
  'processing',
  'converted',
  'saved',
  'failed',
];

/** Statuses fetched for name checks but never shown in the Projects list. */
const HIDDEN_STATUSES: readonly RunStatus[] = ['created'];

export const STATUS_FILTERS = ['all', 'saved', 'converted', 'failed'] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

/** The Projects page: a searchable, globally sorted list of saved and active runs. */
export class ProjectsListStore {
  items: RunSummary[] = [];
  total = 0;
  page = 0;
  search = '';
  status: StatusFilter = 'all';
  isLoading = false;
  hasLoaded = false;
  error: string | null = null;

  private requestId = 0;
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly root: RootStore;

  constructor(root: RootStore) {
    this.root = root;
    makeAutoObservable<this, 'root' | 'requestId' | 'searchTimer'>(
      this,
      { root: false, items: observableShallow, requestId: false, searchTimer: false },
      { autoBind: true },
    );
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.total / PAGE_SIZE));
  }

  get canGoBack(): boolean {
    return this.page > 0 && !this.isLoading;
  }

  get canGoForward(): boolean {
    return this.page + 1 < this.pageCount && !this.isLoading;
  }

  get hasActiveRuns(): boolean {
    return this.items.some((item) => item.status === 'queued' || item.status === 'processing');
  }

  get isEmpty(): boolean {
    return this.hasLoaded && !this.isLoading && !this.error && this.items.length === 0;
  }

  setSearch(value: string) {
    this.search = value;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(0), SEARCH_DEBOUNCE_MS);
  }

  setStatus(value: StatusFilter) {
    this.status = value;
    void this.load(0);
  }

  nextPage() {
    if (this.canGoForward) void this.load(this.page + 1);
  }

  previousPage() {
    if (this.canGoBack) void this.load(this.page - 1);
  }

  /** `silent` refreshes in the background without the loading state (no dimming of the table). */
  async load(page = this.page, silent = false) {
    const requestId = ++this.requestId;
    this.page = page;
    if (!silent) this.isLoading = true;
    if (!silent) this.error = null;

    try {
      const requiredCount = (page + 1) * PAGE_SIZE;
      const offsets = Array.from(
        { length: Math.ceil(requiredCount / API_PAGE_SIZE) },
        (_, index) => index * API_PAGE_SIZE,
      );
      const statuses = (this.status === 'all' ? LISTED_STATUSES : [this.status]).filter(
        (status) => !HIDDEN_STATUSES.includes(status),
      );
      const results = await Promise.all(
        statuses.map(async (status) => {
          const pages = await Promise.all(
            offsets.map((offset) =>
              this.root.api.list({
                status,
                project_name: this.search.trim() || undefined,
                limit: Math.min(API_PAGE_SIZE, requiredCount - offset),
                offset,
              }),
            ),
          );
          if (pages.some((result) => !Array.isArray(result?.items))) {
            throw new Error('Unexpected response from the runs API.');
          }
          return {
            total: pages[0]?.total ?? 0,
            items: pages.flatMap((result) => result.items),
          };
        }),
      );
      if (requestId !== this.requestId) return;
      runInAction(() => {
        const allItems = results.flatMap((result) => result.items);
        allItems.sort((a, b) => {
          const timeDifference = Date.parse(b.created_at) - Date.parse(a.created_at);
          return timeDifference || a.run_id.localeCompare(b.run_id);
        });
        this.items = allItems.slice(page * PAGE_SIZE, requiredCount);
        this.total = results.reduce((sum, result) => sum + result.total, 0);
      });
    } catch (error) {
      if (requestId !== this.requestId) return;
      runInAction(() => {
        if (!silent) this.error = errorMessage(error, 'Could not load projects.');
      });
    } finally {
      if (requestId === this.requestId) {
        runInAction(() => {
          this.isLoading = false;
          this.hasLoaded = true;
        });
      }
    }
  }
}
