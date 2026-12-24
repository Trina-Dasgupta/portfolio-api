import { StatusCodes } from "http-status-codes";
import Cv from "../models/CvModel.js";
import { ApiResponse } from "../utils/apiResponse.js";

const details = ({ fileName, size, updatedAt }) => ({ fileName, size, updatedAt });

const cleanFileName = (header) => {
  let name = "";
  try {
    name = decodeURIComponent(header || "");
  } catch {
    // A malformed name falls back to the default below
  }
  name = name.replace(/\.pdf$/i, "").replace(/[^\w .-]/g, "_").trim().slice(0, 100);
  return `${name || "CV"}.pdf`;
};

export const getCvController = async (req, res) => {
  try {
    const cv = await Cv.findById("current");
    if (!cv) {
      return ApiResponse.error(res, null, {
        message: "No CV uploaded yet",
        status: StatusCodes.NOT_FOUND,
        log: false,
      });
    }
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${cv.fileName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-cache",
    });
    return res.send(cv.data);
  } catch (error) {
    return ApiResponse.error(res, error, { message: "Error fetching CV" });
  }
};

export const getCvInfoController = async (req, res) => {
  try {
    const cv = await Cv.findById("current").select("-data");
    return ApiResponse.success(res, { data: cv ? details(cv) : null });
  } catch (error) {
    return ApiResponse.error(res, error, { message: "Error fetching CV details" });
  }
};

export const updateCvController = async (req, res) => {
  const file = req.body;
  if (!Buffer.isBuffer(file) || file.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return ApiResponse.error(res, null, {
      message: "Please upload a PDF file",
      status: StatusCodes.BAD_REQUEST,
      log: false,
    });
  }
  try {
    const cv = await Cv.findByIdAndUpdate(
      "current",
      { fileName: cleanFileName(req.get("X-File-Name")), size: file.length, data: file },
      { new: true, upsert: true, runValidators: true }
    );
    return ApiResponse.success(res, { message: "CV updated", data: details(cv) });
  } catch (error) {
    return ApiResponse.error(res, error, { message: "Error saving CV" });
  }
};
