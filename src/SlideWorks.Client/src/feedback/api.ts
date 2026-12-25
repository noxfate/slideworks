import { api } from '../api/client';
import type { DeckFeedbackView, SlideCommentView } from './types';

export const getFeedback = (deckId: string): Promise<DeckFeedbackView> =>
  api.get(`/api/decks/${encodeURIComponent(deckId)}/feedback`);

export const addComment = (deckId: string, slide: number, text: string): Promise<SlideCommentView> =>
  api.post(`/api/decks/${encodeURIComponent(deckId)}/slides/${slide}/feedback`, { text });

export const editComment = (
  deckId: string,
  slide: number,
  id: string,
  text: string,
): Promise<SlideCommentView> =>
  api.put(`/api/decks/${encodeURIComponent(deckId)}/slides/${slide}/feedback/${id}`, { text });

export const deleteComment = (deckId: string, slide: number, id: string): Promise<void> =>
  api.del(`/api/decks/${encodeURIComponent(deckId)}/slides/${slide}/feedback/${id}`);

export const resolveComment = (
  deckId: string,
  slide: number,
  id: string,
): Promise<SlideCommentView> =>
  api.post(`/api/decks/${encodeURIComponent(deckId)}/slides/${slide}/feedback/${id}/resolve`, {});

export const rejectComment = (
  deckId: string,
  slide: number,
  id: string,
): Promise<SlideCommentView> =>
  api.post(`/api/decks/${encodeURIComponent(deckId)}/slides/${slide}/feedback/${id}/reject`, {});
