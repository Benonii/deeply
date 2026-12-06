import type { ModulePack } from '../../lib/courseSchema';
import type { FlowBlock } from '../../lib/types';

export const REQUEST_FLOW: FlowBlock = {
  type: 'flow',
  title: 'A request, step by step',
  nodes: [
    { id: 'client', label: 'Client', col: 0, row: 1 },
    { id: 'server', label: 'Server', col: 2, row: 1 },
    { id: 'store', label: 'Store', col: 4, row: 1 }
  ],
  edges: [
    { id: 'request', from: 'client', to: 'server', label: 'request' },
    { id: 'write', from: 'server', to: 'store', label: 'write' },
    { id: 'reply', from: 'server', to: 'client', label: 'reply' }
  ],
  steps: [
    { title: 'Send', text: 'The client sends a request.', nodes: ['client'], edges: ['request'] },
    { title: 'Handle', text: 'The server handles it.', nodes: ['server'] },
    { title: 'Persist', text: 'The server writes to the store.', nodes: ['server', 'store'], edges: ['write'] },
    { title: 'Reply', text: 'The server replies.', nodes: ['client', 'server'], edges: ['reply'] }
  ]
};

export const TANGLED_FLOW: FlowBlock = {
  ...REQUEST_FLOW,
  nodes: [
    { id: 'client', label: 'Client', col: 0, row: 0 },
    { id: 'server', label: 'Server', col: 2, row: 0 },
    { id: 'store', label: 'Store', col: 0, row: 2 },
    { id: 'cache', label: 'Cache', col: 2, row: 2 },
    { id: 'queue', label: 'Queue', col: 1, row: 1 }
  ],
  edges: [
    { id: 'client-cache', from: 'client', to: 'cache' },
    { id: 'store-server', from: 'store', to: 'server' },
    { id: 'server-store', from: 'server', to: 'store' },
    { id: 'cache-client', from: 'cache', to: 'client' },
    { id: 'queue-server', from: 'queue', to: 'server' }
  ],
  steps: [
    { title: 'Read', text: 'The client reads.', edges: ['client-cache', 'cache-client'] },
    { title: 'Load', text: 'The store loads.', edges: ['store-server', 'server-store'] },
    { title: 'Queue', text: 'The queue wakes the server.', edges: ['queue-server'] }
  ]
};

export const CRAMPED_FLOW: FlowBlock = {
  ...REQUEST_FLOW,
  nodes: [
    { id: 'client', label: 'Client', x: 40, y: 40 },
    { id: 'server', label: 'Server', x: 120, y: 60 },
    { id: 'store', label: 'Authorization middleware', x: 600, y: 40 }
  ]
};

export function buildFlowPack(block: FlowBlock): ModulePack {
  return {
    id: 'requests',
    n: 1,
    title: 'Requests',
    kicker: 'One request',
    minutes: 5,
    summary: 'Follow one request through a server.',
    sections: [{ id: 'request', title: 'A request', blocks: [block] }]
  };
}
