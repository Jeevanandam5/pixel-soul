// Everything that makes up the gift. Collection: pixel-storage
//   kind "photo" / "song": one piece of the uploaded file
//   kind "gift":           the name, message and face points now being shown
import { Schema } from 'mongoose';

const point = new Schema({ x: { type: Number, required: true }, y: { type: Number, required: true } }, { _id: false });

const gift = new Schema(
  {
    name: { type: String, required: true },
    nameVariants: { type: String, default: '' },
    message: { type: String, required: true },
    letter: { type: String, default: '' },
    text: { type: Object, default: {} }, // rewritten screen text
    pictures: { type: Object, default: {} }, // own pictures for the game, as data URLs
    extras: { type: Array, default: [] }, // added game items: {id, name, src}
    openAt: { type: String, default: '' }, // when the letter may be opened
    song: { type: String, enum: ['song.mp3', 'song.m4a'], required: true },
    start: { type: Number, default: 0 },
    theme: { type: String, default: 'original' },
    likeness: { type: Number, default: 0.45 },
    marks: {
      leftEye: { type: point, required: true },
      rightEye: { type: point, required: true },
      faceCentre: { type: point, required: true },
      faceRadius: { type: Number, required: true },
    },
    version: { type: String, required: true },
  },
  { _id: false },
);

export const pixelStorageSchema = new Schema(
  {
    kind: { type: String, enum: ['photo', 'song', 'gift'], required: true },
    // For pieces of a file
    name: String,
    version: String,
    part: Number,
    data: Buffer,
    // For the published gift
    gift,
  },
  { collection: 'pixel-storage', timestamps: true, versionKey: false },
);

pixelStorageSchema.index({ kind: 1, version: 1, name: 1, part: 1 }, { unique: true });
