import "server-only";

import type { Types } from "mongoose";
import { PlatformSettings } from "./model";

export const findPlatformSettings = () =>
  PlatformSettings.findOne({ key: "platform" }).select("uploads reminders").lean().exec();

export const savePlatformSettings = (values: Record<string, unknown>, updatedBy: Types.ObjectId) =>
  PlatformSettings.findOneAndUpdate(
    { key: "platform" },
    { $set: { ...values, updatedBy } },
    { upsert: true, returnDocument: "after", runValidators: true },
  )
    .select("uploads reminders")
    .lean()
    .exec();
