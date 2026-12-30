import { useEffect, useState } from 'react';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { getAuthClient } from '../lib/authClient';
import { shrinkProfilePhoto } from './profilePhotoUpload';

import type { ProfilePhotoSaveResult } from '../../convex/lib/types';

const SAVE_FAILED_MESSAGE = "That didn't save. Try again.";

const PROVIDER_NAMES: Record<string, string> = { github: 'GitHub', google: 'Google', credential: 'Email' };

function readErrorMessage(caughtError: unknown): string {
  return caughtError instanceof Error && caughtError.message ? caughtError.message : SAVE_FAILED_MESSAGE;
}

async function updateProfile(fields: { name?: string; image?: string }) {
  const client = getAuthClient();
  if (!client) throw new Error(SAVE_FAILED_MESSAGE);
  const { error } = await client.updateUser(fields);
  if (error) throw new Error(error.message ?? SAVE_FAILED_MESSAGE);
}

export function useSignInProviders(): string[] | undefined {
  const [providers, setProviders] = useState<string[] | undefined>(undefined);
  useEffect(() => {
    getAuthClient()
      ?.listAccounts()
      .then(({ data }) =>
        setProviders((data ?? []).map((account) => PROVIDER_NAMES[account.providerId] ?? account.providerId))
      )
      .catch(() => setProviders([]));
  }, []);
  return providers;
}

export function useNameSave() {
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const saveName = async (name: string) => {
    setIsSaving(true);
    setProblem(null);
    try {
      await updateProfile({ name });
    } catch (caughtError) {
      setProblem(readErrorMessage(caughtError));
    }
    setIsSaving(false);
  };
  return { saveName, isSaving, problem };
}

export function usePhotoUpload() {
  const generateUploadUrl = useMutation(anyApi.profilePhotos.generateUploadUrl);
  const savePhoto = useMutation(anyApi.profilePhotos.save);
  const [isUploading, setIsUploading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const uploadPhoto = async (file: File) => {
    setIsUploading(true);
    setProblem(null);
    try {
      const photo = await shrinkProfilePhoto(file);
      const uploadURL = (await generateUploadUrl({})) as string;
      const response = await fetch(uploadURL, { method: 'POST', headers: { 'Content-Type': photo.type }, body: photo });
      if (!response.ok) throw new Error(SAVE_FAILED_MESSAGE);
      const { storageId } = (await response.json()) as { storageId: string };
      const saved = (await savePhoto({ storageId })) as ProfilePhotoSaveResult;
      if (saved.kind === 'rejected') throw new Error(saved.message);
      await updateProfile({ image: saved.url });
    } catch (caughtError) {
      setProblem(readErrorMessage(caughtError));
    }
    setIsUploading(false);
  };

  return { uploadPhoto, isUploading, problem };
}
