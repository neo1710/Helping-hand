import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ICustomAvatar {
  name: string;
  tone: string;
  skin: string;
  hairStyle: string;
  hairColor: string;
  bodyStyle?: 'classic' | 'male' | 'female';
  eyeStyle?: 'round' | 'almond' | 'lash';
  faceDetail?: 'none' | 'freckles' | 'stubble' | 'beard' | 'moustache';
  hairHighlight?: string;
  shoeStyle?: 'auto' | 'high' | 'boots' | 'runner';
  eyesColor?: string;
  headShape?: string;
  chinStyle?: string;
  noseStyle?: string;
  eyebrowStyle?: string;
  clothingStyle?: string;
  outfitColor?: string;
  pantsStyle?: string;
  pantsColor?: string;
  accessory?: string;
  backGear?: string;
  auraEffect?: string;
  expression?: string;
}

export interface IRoadmapConfig {
  theme: string;
  accentMode: string;
  accentColor: string;
  roadStyle: string;
  envEffect: string;
  showChevrons: boolean;
  showPylons: boolean;
  showGrid: boolean;
  ambientSpeed: string;
}

export interface IUser extends Document {
  auth0Id: string;
  username: string;
  name: string;
  email: string;
  picture: string;
  bio: string;
  customAvatar?: ICustomAvatar;
  roadmapTheme?: IRoadmapConfig;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    auth0Id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 30,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    picture: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
      maxlength: 280,
    },
    customAvatar: {
      name: { type: String, default: 'My Hero' },
      tone: { type: String, default: '#06b6d4' },
      skin: { type: String, default: '#f0c4a0' },
      hairStyle: { type: String, default: 'short' },
      bodyStyle: { type: String, default: 'classic' },
      eyeStyle: { type: String, default: 'round' },
      faceDetail: { type: String, default: 'none' },
      hairHighlight: { type: String, default: 'none' },
      shoeStyle: { type: String, default: 'auto' },
      hairColor: { type: String, default: '#2b2118' },
      eyesColor: { type: String, default: '#1a1a2e' },
      headShape: { type: String, default: 'round' },
      chinStyle: { type: String, default: 'soft' },
      noseStyle: { type: String, default: 'button' },
      eyebrowStyle: { type: String, default: 'arched' },
      clothingStyle: { type: String, default: 'hoodie' },
      outfitColor: { type: String, default: '#1e293b' },
      pantsStyle: { type: String, default: 'joggers' },
      pantsColor: { type: String, default: '#0f172a' },
      accessory: { type: String, default: 'none' },
      backGear: { type: String, default: 'none' },
      auraEffect: { type: String, default: 'ring' },
      expression: { type: String, default: 'happy' },
    },
    roadmapTheme: {
      theme: { type: String, default: 'ocean' },
      accentMode: { type: String, default: 'avatar' },
      accentColor: { type: String, default: '#06b6d4' },
      roadStyle: { type: String, default: 'neon' },
      envEffect: { type: String, default: 'aurora' },
      showChevrons: { type: Boolean, default: true },
      showPylons: { type: Boolean, default: true },
      showGrid: { type: Boolean, default: true },
      ambientSpeed: { type: String, default: 'normal' },
    },
  },
  { timestamps: true }
);

const User: Model<IUser> = mongoose.models.User ?? mongoose.model<IUser>('User', UserSchema);
export default User;

