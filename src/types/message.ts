import { AuthData } from "./authData";
import { IUser } from "./user";

export type Attachment = {
  url: string;
  type: string;
  name: string;
  size: number;
};

export type Message = {
  _id: string;
  id: string;
  receiverId: AuthData;
  senderId: AuthData;
  message: string;
  attachments?: Attachment[];
  isDelivered?: boolean;
  isRead: boolean;
  isDeleted?: boolean;
  deletedFor?: string[];
  isEdited?: boolean;
  editedAt?: string | null;
  replyTo?: Message | string | null;
  createdAt: string;
  updatedAt: string;
};

export type GroupedMessage = {
  date: string;
  chats: Message[];
};

export type ILastMessage = {
  _id: string;
  message: string;
  createdAt: string;
  isDelivered?: boolean;
  isRead: boolean;
  senderId?: string; // the mongo _id of who sent the last message
};

export type IChatList = {
  id: string;
  participant: IUser;
  lastMessage: ILastMessage;
  unreadCount: number;
};
