// Kontrak GET /api/home (Beranda, redesign-milestone.md D.1).
import type { Direktorat } from './access';
import type { ISODate } from './common';
import type { BoardMilestone, Task } from './workspace';

export interface HomeTask extends Task {
  /** Pengguna adalah PIC atau pendukung to-do ini. */
  mine: boolean;
}

export interface HomeUnitFilter {
  id: string;
  name: string;
  type: 'DIREKTORAT' | 'SEKRETARIAT';
  direktorat_code: Direktorat | null;
  teams: { id: string; name: string }[];
}

export interface HomeData {
  today: ISODate;
  scope:
    | { mode: 'TEAMS'; team_count: number }
    | { mode: 'ADMIN'; selected: string | null; filters: HomeUnitFilter[]; team_count: number };
  tasks: HomeTask[];
  milestones: Omit<BoardMilestone, 'tasks'>[];
}
