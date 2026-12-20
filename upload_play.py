#!/usr/bin/env python3
"""Upload/promote TrimVault (com.trimvault.app) AAB and Play Store graphics to Google Play Console."""

import json
import os
from pathlib import Path
import sys

import httplib2
from google.oauth2 import service_account
from google_auth_httplib2 import AuthorizedHttp
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

PACKAGE_NAME = "com.trimvault.app"
TRACK = os.environ.get("PLAY_TRACK", "production")
RELEASE_STATUS = os.environ.get("PLAY_RELEASE_STATUS", "completed")
LANGUAGE = "en-US"
SCOPES = ["https://www.googleapis.com/auth/androidpublisher"]

REPO_ROOT = Path(__file__).resolve().parent
SERVICE_ACCOUNT_FILE = REPO_ROOT / "play-service-account.json"
AAB_FILE = REPO_ROOT / "android/app/build/outputs/bundle/release/app-release.aab"
ICON_FILE = REPO_ROOT / "design/play-store-icon-512.png"
FEATURE_GRAPHIC_FILE = REPO_ROOT / "design/feature-graphic-1024x500.png"


def format_http_error(err: HttpError) -> str:
    status = getattr(err.resp, "status", "unknown")
    message = str(err)
    try:
        payload = json.loads(err.content.decode("utf-8"))
        error_obj = payload.get("error", {})
        if isinstance(error_obj, dict) and error_obj.get("message"):
            message = error_obj["message"]
    except Exception:
        pass
    return f"HTTP {status}: {message}"


def main() -> int:
    if not SERVICE_ACCOUNT_FILE.is_file():
        print(f"ERROR: Missing service account key file: {SERVICE_ACCOUNT_FILE}", file=sys.stderr)
        return 1

    credentials = service_account.Credentials.from_service_account_file(
        str(SERVICE_ACCOUNT_FILE), scopes=SCOPES
    )
    ca_certs = os.environ.get("SSL_CERT_FILE") or (
        "/etc/ssl/certs/ca-certificates.crt"
        if os.path.isfile("/etc/ssl/certs/ca-certificates.crt")
        else None
    )
    authed_http = AuthorizedHttp(credentials, http=httplib2.Http(ca_certs=ca_certs))
    service = build("androidpublisher", "v3", http=authed_http, cache_discovery=False)

    try:
        # 1. Create edit
        edit = service.edits().insert(body={}, packageName=PACKAGE_NAME).execute()
        edit_id = edit["id"]
        print(f"Created edit: {edit_id}")

        # 2. Reuse existing bundle if already uploaded, otherwise upload AAB
        existing_bundles = (
            service.edits().bundles().list(editId=edit_id, packageName=PACKAGE_NAME).execute()
        ).get("bundles", [])
        if existing_bundles:
            version_code = max(b["versionCode"] for b in existing_bundles)
            print(f"Reusing existing uploaded bundle: versionCode={version_code}")
        else:
            if not AAB_FILE.is_file():
                print(f"ERROR: Missing AAB file: {AAB_FILE}", file=sys.stderr)
                return 1
            print(f"Uploading AAB: {AAB_FILE} ...")
            bundle_media = MediaFileUpload(
                str(AAB_FILE), mimetype="application/octet-stream", resumable=True
            )
            bundle_resp = (
                service.edits()
                .bundles()
                .upload(editId=edit_id, packageName=PACKAGE_NAME, media_body=bundle_media)
                .execute()
            )
            version_code = bundle_resp["versionCode"]
            print(f"Uploaded bundle successfully. versionCode={version_code}")

        # 3. Assign versionCode to target track (production / completed)
        track_body = {
            "track": TRACK,
            "releases": [
                {
                    "versionCodes": [str(version_code)],
                    "status": RELEASE_STATUS,
                }
            ],
        }
        service.edits().tracks().update(
            editId=edit_id, packageName=PACKAGE_NAME, track=TRACK, body=track_body
        ).execute()
        print(f"Assigned versionCode={version_code} to '{TRACK}' track (status={RELEASE_STATUS}).")

        # 4. Ensure Play Store listing icon & feature graphic are up to date on en-US
        graphics = [
            ("icon", ICON_FILE),
            ("featureGraphic", FEATURE_GRAPHIC_FILE),
        ]
        for image_type, image_path in graphics:
            if not image_path.is_file():
                print(f"Skipping {image_type}: file not found at {image_path}")
                continue
            try:
                media = MediaFileUpload(str(image_path), mimetype="image/png", resumable=False)
                service.edits().images().upload(
                    editId=edit_id,
                    packageName=PACKAGE_NAME,
                    language=LANGUAGE,
                    imageType=image_type,
                    media_body=media,
                ).execute()
                print(f"Uploaded {image_type} ({LANGUAGE}): {image_path.name}")
            except HttpError as err:
                print(f"WARNING: Could not upload {image_type}: {format_http_error(err)}")

        # 5. Commit edit
        commit_resp = service.edits().commit(editId=edit_id, packageName=PACKAGE_NAME).execute()
        committed_id = commit_resp.get("id", edit_id)
        print(f"COMMITTED_EDIT_ID={committed_id}")
        print(f"FINAL_VERSION_CODE={version_code}")
        print(f"TRACK={TRACK}")
        print(f"STATUS={RELEASE_STATUS}")
        return 0
    except HttpError as err:
        print(f"PLAY_API_ERROR: {format_http_error(err)}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
