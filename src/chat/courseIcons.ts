import {
  Atom,
  Boxes,
  Brain,
  Calculator,
  ChartLine,
  Cloud,
  Code,
  Cpu,
  Database,
  Dna,
  FlaskConical,
  Gauge,
  GitBranch,
  Globe,
  Image,
  KeyRound,
  Landmark,
  Languages,
  Layers,
  Lock,
  MessageSquare,
  Music,
  Network,
  Palette,
  Puzzle,
  Rocket,
  Ruler,
  Server,
  Shield,
  Sigma,
  Smartphone,
  Sprout,
  Terminal,
  Timer,
  Wallet,
  Zap
} from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

const COURSE_ICON_KEYWORDS: [LucideIcon, string[]][] = [
  [KeyRound, ['oauth', 'auth', 'login', 'sign-in', 'pkce', 'token', 'jwt', 'session', 'password', 'key']],
  [Lock, ['encrypt', 'aes', 'cipher', 'crypto', 'tls', 'ssl', 'secret', 'shamir', 'hash']],
  [Shield, ['security', 'custody', 'attack', 'vulnerab', 'privacy', 'threat']],
  [Zap, ['cach', 'fast', 'latency', 'performance', 'speed']],
  [Database, ['database', 'postgres', 'sql', 'index', 'query', 'storage', 'sqlite', 'redis']],
  [Network, ['network', 'tcp', 'http', 'dns', 'protocol', 'distributed', 'consensus', 'raft', 'paxos', 'crdt']],
  [GitBranch, ['git', 'version control', 'merge', 'branch']],
  [Cpu, ['cpu', 'gpu', 'webgpu', 'shader', 'compiler', 'assembly', 'hardware', 'chip']],
  [Brain, ['neural', 'machine learning', 'llm', 'model', 'transformer', 'attention', 'ai ', 'agent', 'brain']],
  [Terminal, ['shell', 'bash', 'cli', 'terminal', 'linux', 'unix', 'kernel']],
  [Server, ['server', 'backend', 'api', 'rest', 'grpc']],
  [Cloud, ['cloud', 'kubernetes', 'docker', 'container', 'deploy', 'aws']],
  [Boxes, ['package', 'bundler', 'module', 'dependency', 'build']],
  [Layers, ['architecture', 'design pattern', 'react', 'framework', 'render']],
  [Smartphone, ['mobile', 'ios', 'android', 'app']],
  [Globe, ['web', 'browser', 'internet', 'html', 'css']],
  [Code, ['code', 'program', 'rust', 'python', 'javascript', 'typescript', 'golang', 'language']],
  [Dna, ['dna', 'gene', 'biology', 'cell', 'protein', 'evolution']],
  [FlaskConical, ['chemistry', 'chemical', 'reaction', 'molecule']],
  [Atom, ['physics', 'quantum', 'particle', 'relativity']],
  [Sigma, ['math', 'algebra', 'calculus', 'statistic', 'probability', 'proof', 'theorem']],
  [Calculator, ['arithmetic', 'number', 'accounting']],
  [Ruler, ['geometry', 'measure', 'unit']],
  [ChartLine, ['econom', 'market', 'finance', 'stock', 'invest', 'chart']],
  [Wallet, ['money', 'payment', 'bank', 'budget']],
  [Landmark, ['history', 'law', 'government', 'politic', 'philosophy']],
  [Languages, ['spanish', 'french', 'japanese', 'grammar', 'linguistic']],
  [Music, ['music', 'audio', 'sound', 'synth']],
  [Palette, ['design', 'color', 'typography', 'art']],
  [Image, ['image', 'photo', 'video', 'graphics']],
  [Sprout, ['plant', 'garden', 'ecology', 'climate']],
  [Rocket, ['space', 'rocket', 'orbit', 'astronomy']],
  [Timer, ['time', 'schedul', 'clock', 'concurren', 'async']],
  [Gauge, ['benchmark', 'profil', 'measure']],
  [MessageSquare, ['chat', 'message', 'communication', 'writing']],
  [Puzzle, ['algorithm', 'puzzle', 'graph', 'tree', 'sort']]
];

function listCourseIcons(title: string): LucideIcon[] {
  const searchText = ` ${title.toLowerCase()} `;
  return COURSE_ICON_KEYWORDS.filter(([, keywords]) => keywords.some((keyword) => searchText.includes(keyword))).map(
    ([icon]) => icon
  );
}

export function readCourseIcon(title: string, parentTitle?: string | null): LucideIcon | null {
  const parentIcon = parentTitle ? readCourseIcon(parentTitle) : null;
  return listCourseIcons(title).find((icon) => icon !== parentIcon) ?? null;
}
