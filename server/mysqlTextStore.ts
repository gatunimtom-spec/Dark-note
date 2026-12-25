import type { TextRecordDto } from "@shared/texts";
import type { InsertTextRecord } from "../drizzle/schema";
import {
  deleteText,
  getTextBySlug,
  insertText,
  listTexts,
  updateText,
} from "./textsDb";
import type { TextRepository } from "./textApi";

export class MysqlTextStore implements TextRepository {
  getTextBySlug(slug: string): Promise<TextRecordDto | null> {
    return getTextBySlug(slug);
  }

  insertText(
    record: Pick<TextRecordDto, "slug" | "title" | "content">
  ): Promise<TextRecordDto | null> {
    return insertText(record as InsertTextRecord);
  }

  listTexts(): Promise<TextRecordDto[]> {
    return listTexts();
  }

  updateText(
    slug: string,
    update: Pick<TextRecordDto, "title" | "content">
  ): Promise<TextRecordDto | null> {
    return updateText(slug, update);
  }

  deleteText(slug: string): Promise<boolean> {
    return deleteText(slug);
  }
}
