// The one person who may set up the gift. Collection: pixel-user
import { Schema } from 'mongoose';

export const pixelUserSchema = new Schema(
  {
    // A fixed id: the database itself then refuses a second user.
    _id: { type: String, default: 'owner' },
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 40 },
    passwordHash: { type: String, required: true }, // scrypt; the password is never stored
    salt: { type: String, required: true },
  },
  { collection: 'pixel-user', timestamps: true, versionKey: false },
);
