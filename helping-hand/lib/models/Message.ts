import { interactions, type Interaction } from '../avatarInteractions';
import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMessage extends Document {
  conversationKey: string;
  sender: mongoose.Types.ObjectId;
  recipient: mongoose.Types.ObjectId;
  content: string;
  interaction?: Interaction;
  readAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    conversationKey: {
      type: String,
      required: true,
      index: true,
    },
    sender: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipient: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    interaction: { type: String, enum: Object.keys(interactions) },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

MessageSchema.index({ conversationKey: 1, createdAt: -1 });
MessageSchema.index({ recipient: 1, readAt: 1 });

const Message: Model<IMessage> =
  mongoose.models.Message ?? mongoose.model<IMessage>('Message', MessageSchema);

export default Message;
