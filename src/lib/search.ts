import { invoke } from "@tauri-apps/api/core";
export interface Hit { path: string; rel: string; line: number; col: number; text: string; }
export interface Out { hits: Hit[]; files: number; truncated: boolean; }
export const listFiles = () => invoke<string[]>("list_files");
export const searchText = (query: string, caseSensitive: boolean, wholeWord: boolean, useRegex: boolean) => invoke<Out>("search_text", { query, caseSensitive, wholeWord, useRegex });
