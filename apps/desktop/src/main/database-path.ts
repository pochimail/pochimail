import { join } from "node:path";

const DATABASE_FILE = "pochimail.db";

export const databasePathFor = (userData: string): string => join(userData, DATABASE_FILE);
