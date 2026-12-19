export interface DriveMediaFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  thumbnailLink?: string;
  webViewLink?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function handleDriveResponse(res: Response): Promise<Response> {
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Google Drive request failed (${res.status}).`);
  }
  return res;
}

/** Lists real image and video files from the signed-in user's Google Drive. */
export async function listDriveMediaFiles(
  accessToken: string,
  options: { kind?: 'all' | 'image' | 'video'; queryText?: string } = {}
): Promise<DriveMediaFile[]> {
  const filters: string[] = ['trashed = false'];
  if (options.kind === 'image') {
    filters.push("mimeType contains 'image/'");
  } else if (options.kind === 'video') {
    filters.push("mimeType contains 'video/'");
  } else {
    filters.push("(mimeType contains 'image/' or mimeType contains 'video/')");
  }

  const trimmed = options.queryText?.trim();
  if (trimmed) {
    const escaped = trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    filters.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: filters.join(' and '),
    pageSize: '30',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,size,modifiedTime,thumbnailLink,webViewLink)',
  });

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  await handleDriveResponse(res);
  const data = (await res.json()) as { files?: DriveMediaFile[] };
  return data.files ?? [];
}

/** Downloads a media file from Google Drive into a local browser File object. */
export async function downloadDriveFileAsLocalFile(
  accessToken: string,
  file: DriveMediaFile
): Promise<File> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  await handleDriveResponse(res);
  const blob = await res.blob();
  return new File([blob], file.name, { type: file.mimeType || blob.type });
}

/** Uploads an exported Blob/File directly to the user's Google Drive. */
export async function uploadFileToDrive(
  accessToken: string,
  blob: Blob,
  filename: string,
  mimeType: string
): Promise<DriveMediaFile> {
  const boundary = `trimvault_${Date.now()}`;
  const metadata = JSON.stringify({ name: filename, mimeType });

  const headerPart = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
      `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    ],
    { type: 'text/plain' }
  );
  const footerPart = new Blob([`\r\n--${boundary}--`], { type: 'text/plain' });
  const multipartBody = new Blob([headerPart, blob, footerPart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  await handleDriveResponse(res);
  return (await res.json()) as DriveMediaFile;
}

/** Deletes a file from Google Drive (must ONLY be called after explicit user confirmation). */
export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  await handleDriveResponse(res);
}
