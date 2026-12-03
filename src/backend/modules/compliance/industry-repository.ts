import "server-only";

import { Types } from "mongoose";
import { IndustryModel } from "./industry-model";

export const listIndustries = (organizationId: string) =>
  IndustryModel.find({ organizationId }).sort({ normalizedName: 1 }).lean().exec();

export const findIndustry = (organizationId: string, name: string) =>
  IndustryModel.findOne({ organizationId, normalizedName: name.trim().toLocaleLowerCase("en-IE") })
    .lean()
    .exec();

export const findIndustryByValue = (organizationId: string, value: string) =>
  IndustryModel.findOne({ organizationId, $or: [{ value }, { value: { $exists: false }, name: value }] })
    .lean()
    .exec();

export const findIndustryById = (organizationId: string, industryId: string) =>
  IndustryModel.findOne({ _id: industryId, organizationId }).lean().exec();

export const createIndustry = (values: {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  value: string;
  name: string;
  normalizedName: string;
  createdBy: string;
}) => IndustryModel.create(values);

export const renameIndustry = (
  organizationId: string,
  industryId: string,
  values: { name: string; normalizedName: string; value: string },
) =>
  IndustryModel.findOneAndUpdate(
    { _id: industryId, organizationId },
    { $set: values },
    { returnDocument: "after", runValidators: true },
  )
    .lean()
    .exec();

export const setIndustryStatus = (
  organizationId: string,
  industryId: string,
  status: "active" | "archived",
) =>
  IndustryModel.findOneAndUpdate(
    { _id: industryId, organizationId },
    { $set: { status } },
    { returnDocument: "after", runValidators: true },
  )
    .lean()
    .exec();
