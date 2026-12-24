import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { deleteS3Object } from "../services/s3Services.js";
import { ApiResponse } from "../utils/apiResponse.js";

// Handles DELETE /:id for one kind of content, and removes its uploaded images
export const deleteItem = (Model) => async (req, res) => {
  const { id } = req.params;
  const name = Model.modelName;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return ApiResponse.error(res, null, {
      message: `Invalid ${name.toLowerCase()} ID`,
      status: StatusCodes.BAD_REQUEST,
      log: false,
    });
  }

  try {
    const item = await Model.findByIdAndDelete(id);
    if (!item) {
      return ApiResponse.error(res, null, {
        message: `${name} not found`,
        status: StatusCodes.NOT_FOUND,
        log: false,
      });
    }

    // The item is already gone, so a file that can't be removed is only logged
    const files = [item.companyLogo, ...(item.images ?? [])].filter(Boolean);
    const results = await Promise.allSettled(
      files.map((url) => deleteS3Object({ Key: url.split("/").pop(), url }))
    );
    for (const { status, reason } of results) {
      if (status === "rejected") console.error("Removing an image failed:", reason?.message);
    }

    return ApiResponse.success(res, { message: `${name} deleted` });
  } catch (error) {
    return ApiResponse.error(res, error, { message: `Error deleting the ${name.toLowerCase()}` });
  }
};
