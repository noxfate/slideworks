export const feedbackTestIds = {
  panel: 'feedback-panel',
  addForm: 'feedback-add-form',
  addInput: 'feedback-add-input',
  submitButton: 'feedback-submit',
  comment: (id: string) => `feedback-comment-${id}`,
  resolveButton: (id: string) => `feedback-resolve-${id}`,
  rejectButton: (id: string) => `feedback-reject-${id}`,
  editButton: (id: string) => `feedback-edit-${id}`,
  deleteButton: (id: string) => `feedback-delete-${id}`,
};
