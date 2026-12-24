import type { AccountClient } from "../AccountClient";

export function createFoldersApi(c: AccountClient) {
  async function getFoldersWithStats(): Promise<any> {
    try {
      const token = c.token();

      const tryFetch = async (baseUrl: string) => {
        const cleanBase = baseUrl.replace(/\/$/, "");
        const tempInstance = c.rawAxios({
          baseURL: cleanBase,
          timeout: 10000,
          headers: {
            Accept: "application/json",
            "User-Agent": "Termix-Mobile",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });

        try {
          const response = await tempInstance.get("/host/folders");
          return response.data;
        } catch (err: any) {
          if (err.response?.status === 404) {
            return null;
          }
          throw err;
        }
      };

      const sshBase = c.sshBase();
      let data = await tryFetch(sshBase);

      if (data === null) {
        const rootBase = c.rootBase();
        data = await tryFetch(rootBase);
      }
      return data || [];
    } catch (error) {
      return [];
    }
  }

  async function renameFolder(oldName: string, newName: string): Promise<any> {
    try {
      const response = await c.http.auth.put("/host/folders/rename", {
        oldName,
        newName,
      });
      return response.data;
    } catch (error) {
      c.fail(error, "rename folder");
    }
  }

  return {
    getFoldersWithStats,
    renameFolder,
  };
}

export type FoldersApi = ReturnType<typeof createFoldersApi>;
