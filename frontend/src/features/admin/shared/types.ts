export type Notify = (type: 'success' | 'error', message: string) => void;

export interface CustomStageDraft {
  name: string;
  category: string;
  targetDate: string;
  insertAfterOrder: number;
}
