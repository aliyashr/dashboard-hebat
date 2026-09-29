export type NotifyAction = {
  label: string;
  onClick: () => void;
};

export type Notify = (
  type: 'success' | 'error',
  message: string,
  action?: NotifyAction
) => void;
export interface CustomStageDraft {
  name: string;
  category: string;
  targetDate: string;
  insertAfterOrder: number;
}
