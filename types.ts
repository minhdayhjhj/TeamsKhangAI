
export enum AppMode {
  Chat = 'Chat',
  IDE = 'IDE',
  Image = 'Image',
}

export enum MessageSender {
  User = 'user',
  AI = 'ai',
}

export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
}

export interface Message {
  id: string;
  sender: MessageSender;
  text: string;
  timestamp: string;
  sources?: GroundingChunk[];
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: string;
}

export interface UploadedFile {
  name: string;
  content: string;
  status: 'analyzing' | 'ready' | 'error';
}

export enum IdeAction {
  Debug = 'Debug',
  Suggest = 'Suggest',
  Format = 'Format',
  Run = 'Run',
}
