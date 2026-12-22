import type { AccountClient } from "../AccountClient";
import { fileLogger } from "@/core/log/logger";
import type { TrashItem } from "../types";
import { t } from "@/i18n";
import { createFileStreams } from "./file-streams";

export function createFilesApi(c: AccountClient) {
  async function connectSSH(
    sessionId: string,
    config: {
      hostId?: number;
      syncId?: string;
      ip: string;
      port: number;
      username: string;
      password?: string;
      sshKey?: string;
      keyPassword?: string;
      authType?: string;
      credentialId?: number;
      userId?: string;
      forceKeyboardInteractive?: boolean;
      overrideCredentialUsername?: boolean;
      jumpHosts?: { hostId: number }[];
    },
  ): Promise<any> {
    try {
      const response = await c.http.files.post("/ssh/connect", {
        sessionId,
        ...config,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "connect SSH");
    }
  }

  async function verifySSHWarpgate(
    sessionId: string,
    warpgateUrl: string,
    securityKey?: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.post("/ssh/connect-warpgate", {
        sessionId,
        warpgateUrl,
        securityKey,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "verify SSH Warpgate");
    }
  }

  async function disconnectSSH(sessionId: string): Promise<any> {
    try {
      const response = await c.http.files.post("/ssh/disconnect", {
        sessionId,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "disconnect SSH");
    }
  }

  async function verifySSHTOTP(
    sessionId: string,
    totpCode: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.post("/ssh/connect-totp", {
        sessionId,
        totpCode,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "verify SSH TOTP");
    }
  }

  async function keepSSHAlive(sessionId: string): Promise<any> {
    try {
      const response = await c.http.files.post("/ssh/keepalive", {
        sessionId,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "SSH keepalive");
    }
  }

  async function listSSHFiles(
    sessionId: string,
    path: string,
  ): Promise<{ files: any[]; path: string }> {
    try {
      const response = await c.http.files.get("/ssh/listFiles", {
        params: { sessionId, path },
      });
      return response.data || { files: [], path };
    } catch (error) {
      c.fail(error, "list SSH files");
      return { files: [], path };
    }
  }

  async function identifySSHSymlink(
    sessionId: string,
    path: string,
  ): Promise<{ path: string; target: string; type: "directory" | "file" }> {
    try {
      const response = await c.http.files.get("/ssh/identifySymlink", {
        params: { sessionId, path },
      });
      return response.data;
    } catch (error) {
      c.fail(error, "identify SSH symlink");
    }
  }

  async function readSSHFile(
    sessionId: string,
    path: string,
  ): Promise<{ content: string; path: string; encoding?: "utf8" | "base64" }> {
    try {
      const response = await c.http.files.get("/ssh/readFile", {
        params: { sessionId, path },
      });
      return response.data;
    } catch (error: any) {
      if (error?.response?.status === 404) {
        const customError: any = new Error(t("api.modules.files.fileNotFound"));
        customError.response = error.response;
        customError.isFileNotFound = error.response.data?.fileNotFound || true;
        throw customError;
      }
      c.fail(error, "read SSH file");
    }
  }

  async function writeSSHFile(
    sessionId: string,
    path: string,
    content: string,
    hostId?: number,
    userId?: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.post("/ssh/writeFile", {
        sessionId,
        path,
        content,
        hostId,
        userId,
      });

      if (
        response.data &&
        (response.data.message === "File written successfully" ||
          response.status === 200)
      ) {
        return response.data;
      } else {
        throw new Error(t("api.modules.files.fileWriteOperationDidNot"));
      }
    } catch (error) {
      c.fail(error, "write SSH file");
    }
  }

  async function createSSHFile(
    sessionId: string,
    path: string,
    fileName: string,
    content: string = "",
    hostId?: number,
    userId?: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.post("/ssh/createFile", {
        sessionId,
        path,
        fileName,
        content,
        hostId,
        userId,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "create SSH file");
    }
  }

  async function createSSHFolder(
    sessionId: string,
    path: string,
    folderName: string,
    hostId?: number,
    userId?: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.post("/ssh/createFolder", {
        sessionId,
        path,
        folderName,
        hostId,
        userId,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "create SSH folder");
    }
  }

  async function deleteSSHItem(
    sessionId: string,
    path: string,
    isDirectory: boolean,
    hostId?: number,
    userId?: string,
    permanent?: boolean,
  ): Promise<any> {
    try {
      const response = await c.http.files.delete("/ssh/deleteItem", {
        data: {
          sessionId,
          path,
          isDirectory,
          hostId,
          userId,
          permanent,
        },
      });
      return response.data;
    } catch (error) {
      c.fail(error, "delete SSH item");
    }
  }

  async function listSSHTrash(
    sessionId: string,
  ): Promise<{ items: TrashItem[]; retentionDays: number }> {
    try {
      const response = await c.http.files.get("/ssh/trash", {
        params: { sessionId },
      });
      return {
        items: response.data?.items ?? [],
        retentionDays: response.data?.retentionDays ?? 0,
      };
    } catch (error) {
      c.fail(error, "list SSH trash");
      throw error;
    }
  }

  async function restoreSSHTrashItem(
    sessionId: string,
    id: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.post(`/ssh/trash/${id}/restore`, {
        sessionId,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "restore SSH trash item");
      throw error;
    }
  }

  async function deleteSSHTrashItem(
    sessionId: string,
    id: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.delete(`/ssh/trash/${id}`, {
        data: { sessionId },
      });
      return response.data;
    } catch (error) {
      c.fail(error, "delete SSH trash item");
      throw error;
    }
  }

  async function emptySSHTrash(sessionId: string): Promise<any> {
    try {
      const response = await c.http.files.delete("/ssh/trash", {
        data: { sessionId },
      });
      return response.data;
    } catch (error) {
      c.fail(error, "empty SSH trash");
      throw error;
    }
  }

  async function renameSSHItem(
    sessionId: string,
    oldPath: string,
    newName: string,
    hostId?: number,
    userId?: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.put("/ssh/renameItem", {
        sessionId,
        oldPath,
        newName,
        hostId,
        userId,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "rename SSH item");
      throw error;
    }
  }

  async function copySSHItem(
    sessionId: string,
    sourcePath: string,
    targetDir: string,
    hostId?: number,
    userId?: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.post(
        "/ssh/copyItem",
        {
          sessionId,
          sourcePath,
          targetDir,
          hostId,
          userId,
        },
        {
          timeout: 60000,
        },
      );
      return response.data;
    } catch (error) {
      c.fail(error, "copy SSH item");
      throw error;
    }
  }

  async function moveSSHItem(
    sessionId: string,
    oldPath: string,
    newPath: string,
    hostId?: number,
    userId?: string,
  ): Promise<any> {
    try {
      const response = await c.http.files.put(
        "/ssh/moveItem",
        {
          sessionId,
          oldPath,
          newPath,
          hostId,
          userId,
        },
        {
          timeout: 60000,
        },
      );
      return response.data;
    } catch (error) {
      c.fail(error, "move SSH item");
      throw error;
    }
  }

  async function changeSSHPermissions(
    sessionId: string,
    path: string,
    permissions: string,
    hostId?: number,
    userId?: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      fileLogger.info("Changing SSH file permissions", {
        operation: "change_permissions",
        sessionId,
        path,
        permissions,
        hostId,
        userId,
      });

      const response = await c.http.files.post("/ssh/changePermissions", {
        sessionId,
        path,
        permissions,
        hostId,
        userId,
      });

      fileLogger.success("SSH file permissions changed successfully", {
        operation: "change_permissions",
        sessionId,
        path,
        permissions,
      });

      return response.data;
    } catch (error) {
      fileLogger.error("Failed to change SSH file permissions", error, {
        operation: "change_permissions",
        sessionId,
        path,
        permissions,
      });
      c.fail(error, "change SSH permissions");
      throw error;
    }
  }

  return {
    ...createFileStreams(c),
    connectSSH,
    verifySSHWarpgate,
    disconnectSSH,
    verifySSHTOTP,
    keepSSHAlive,
    listSSHFiles,
    identifySSHSymlink,
    readSSHFile,
    writeSSHFile,
    createSSHFile,
    createSSHFolder,
    deleteSSHItem,
    listSSHTrash,
    restoreSSHTrashItem,
    deleteSSHTrashItem,
    emptySSHTrash,
    renameSSHItem,
    copySSHItem,
    moveSSHItem,
    changeSSHPermissions,
  };
}

export type FilesApi = ReturnType<typeof createFilesApi>;
