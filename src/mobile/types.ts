export interface Colors {
  ground: string;
  raised: string;
  panel: string;
  ink: string;
  inkSoft: string;
  muted: string;
  line: string;
  strongLine: string;
  accent: string;
  accentInk: string;
  onAccent: string;
  second: string;
  secondInk: string;
  third: string;
  thirdInk: string;
  right: string;
  wrong: string;
  scrim: string;
  keyword: string;
  quoted: string;
  comment: string;
  number: string;
  functionName: string;
  typeName: string;
}

export type SessionStatus = 'loading' | 'signedOut' | 'signedIn';

export type TokenAnswer = { kind: 'token'; token: string } | { kind: 'signed out' };

export type SignInPhase =
  | { kind: 'idle' }
  | { kind: 'waiting'; pairingCode: string }
  | { kind: 'finishing' }
  | { kind: 'problem'; message: string };

export interface MessagePart {
  type: string;
  [field: string]: unknown;
}

export interface ToolPart extends MessagePart {
  toolCallId: string;
  toolName?: string;
  state: 'input-streaming' | 'input-available' | 'output-available' | 'output-error';
  input?: unknown;
  output?: unknown;
}

export interface ToolCardProps<Output> {
  toolCallId: string;
  toolName: string;
  input: unknown;
  output: Output | undefined;
}

export interface ShownMessage {
  id: string;
  role: 'user' | 'assistant';
  parts: MessagePart[];
  metadata?: { isCutOff?: boolean };
}

export type ReplyStatus = 'streaming' | 'finished' | 'failed' | 'stopped';

export interface LiveTurn {
  question: ShownMessage;
  previousMessage: ShownMessage | null;
  reply: ShownMessage | null;
  status: ReplyStatus;
  problem: string | null;
  canRetry: boolean;
}

export interface ReplyChunk {
  type: string;
  [field: string]: unknown;
}

export interface ReplyStream {
  abort: () => void;
}

export interface ReplyHandlers {
  onChunks: (chunks: ReplyChunk[]) => void;
  onEnd: () => void;
  onFailure: (statusCode: number | null, message: string) => void;
}

export interface ReplyRequest extends ReplyHandlers {
  address: string;
  token: string | null;
  body: object;
}
