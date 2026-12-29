/**
 * Where a photo of an entry, a vendor line or a task is stored.
 *
 * The server takes no other name than this one, `.jpg` included, whatever the picture is: its real
 * type goes with the upload as `contentType`. A `.png` here is refused with BAD_PATH.
 */
export function companyPhotoPath(subjectId: string, attachmentId: string): string {
  return `${subjectId}/${attachmentId}/${crypto.randomUUID()}.jpg`;
}
