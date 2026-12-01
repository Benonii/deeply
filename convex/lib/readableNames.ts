export const ABBREVIATIONS: Record<string, string> = {
  acc: 'accumulator or total',
  addr: 'address',
  arg: 'argument',
  args: 'arguments, or what they hold',
  arr: 'what the list holds',
  attr: 'attribute',
  avg: 'average',
  btn: 'button',
  buf: 'buffer, or what it holds',
  calc: 'calculate',
  cb: 'what the callback does',
  cfg: 'configuration',
  cnt: 'count',
  col: 'column',
  conf: 'configuration',
  ct: 'ciphertext',
  ctx: 'context',
  cur: 'current',
  curr: 'current',
  dec: 'decrypted or decoded',
  del: 'delete',
  desc: 'description',
  dest: 'destination',
  dir: 'directory',
  doc: 'document',
  dst: 'destination',
  el: 'element',
  elem: 'element',
  enc: 'encryption or encoded',
  eph: 'ephemeral, or what the value is for',
  err: 'error',
  evt: 'event',
  exp: 'expected or exponent',
  fmt: 'format',
  fn: 'what the function does',
  func: 'what the function does',
  idx: 'index',
  impl: 'implementation',
  init: 'initial',
  iter: 'iterator',
  ix: 'index',
  kv: 'entry',
  len: 'length',
  lst: 'what the list holds',
  mac: 'authentication',
  mgr: 'manager',
  msg: 'message',
  num: 'number, or what it counts',
  obj: 'what the object represents',
  opt: 'option',
  opts: 'options',
  param: 'parameter',
  params: 'parameters',
  pk: 'public key',
  pkt: 'packet',
  pos: 'position',
  priv: 'private',
  prev: 'previous',
  pt: 'plaintext or point',
  pub: 'public',
  pwd: 'password',
  ref: 'reference, or what it points to',
  req: 'request',
  res: 'response or result',
  ret: 'result',
  sig: 'signature',
  sk: 'secret key',
  src: 'source',
  str: 'what the text holds',
  tmp: 'what the value holds',
  temp: 'what the value holds',
  usr: 'user',
  util: 'what it helps with',
  utils: 'what it helps with',
  val: 'value, or what it holds',
  vals: 'values, or what they hold',
  var: 'what the value holds'
};

export const ALLOWED_TERMS = new Set([
  'aes',
  'ai',
  'api',
  'ascii',
  'cli',
  'cpu',
  'crdt',
  'css',
  'dns',
  'dom',
  'gpu',
  'hmac',
  'html',
  'http',
  'https',
  'id',
  'ids',
  'io',
  'ip',
  'json',
  'jwt',
  'llm',
  'lww',
  'mcp',
  'md5',
  'nonce',
  'npm',
  'oauth',
  'os',
  'pdf',
  'pkce',
  'ram',
  'rga',
  'rsa',
  'sha1',
  'sha256',
  'sha512',
  'sql',
  'ssl',
  'svg',
  'tcp',
  'tls',
  'udp',
  'ui',
  'uri',
  'url',
  'urls',
  'utf8',
  'uuid',
  'xml'
]);

export const VAGUE_WORDS = new Set([
  'data',
  'element',
  'elements',
  'info',
  'item',
  'items',
  'object',
  'out',
  'output',
  'result',
  'results',
  'stuff',
  'temp',
  'thing',
  'things',
  'value',
  'values'
]);

const COORDINATE_NAMES = new Set(['x', 'y', 'z']);

export function splitNameWords(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word.length > 0)
    .map((word) => word.toLowerCase());
}

export function findNameProblem(name: string): string | null {
  const trimmed = name.replace(/^_+|_+$/g, '');
  if (trimmed.length === 0) return null;
  if (/[A-Za-z0-9]_+$/.test(name)) return `"${name}" dodges a built-in with a trailing underscore: name what it does`;
  if (trimmed.length === 1 && !COORDINATE_NAMES.has(trimmed.toLowerCase()))
    return `single-letter name "${name}": name it after what it holds`;
  for (const word of splitNameWords(trimmed)) {
    if (ALLOWED_TERMS.has(word)) continue;
    const suggestion = ABBREVIATIONS[word];
    if (suggestion !== undefined) return `"${word}" in "${name}" is abbreviated: use ${suggestion}`;
  }
  if (splitNameWords(trimmed).every((word) => VAGUE_WORDS.has(word)))
    return `"${name}" is vague: name what the value holds`;
  return null;
}
