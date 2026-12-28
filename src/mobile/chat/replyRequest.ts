import { readReplyChunks } from './eventStream';

import type { ReplyRequest, ReplyStream } from '../types';

const OK_STATUS = 200;

export function openReplyStream({ address, token, body, onChunks, onEnd, onFailure }: ReplyRequest): ReplyStream {
  const request = new XMLHttpRequest();
  let readTo = 0;
  const readNewChunks = () => {
    if (request.status !== OK_STATUS) return;
    const progress = readReplyChunks(request.responseText, readTo);
    readTo = progress.readTo;
    if (progress.chunks.length > 0) onChunks(progress.chunks);
  };
  request.open('POST', address);
  request.setRequestHeader('content-type', 'application/json');
  request.setRequestHeader('accept', 'text/event-stream');
  if (token !== null) request.setRequestHeader('authorization', `Bearer ${token}`);
  request.onprogress = readNewChunks;
  request.onload = () => {
    if (request.status !== OK_STATUS) return onFailure(request.status, request.responseText);
    readNewChunks();
    onEnd();
  };
  request.onerror = () => onFailure(null, '');
  request.send(JSON.stringify(body));
  return { abort: () => request.abort() };
}
