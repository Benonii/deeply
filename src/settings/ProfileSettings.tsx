import { useId, useRef, useState } from 'react';

import { Avatar } from '../account';
import { PROFILE_PHOTO_ACCEPT } from './profilePhotoUpload';
import { useNameSave, usePhotoUpload, useSignInProviders } from './profileHooks';

import type { FormEvent } from 'react';
import type { AccountProfile } from '../types';

const NAME_MAX_LENGTH = 80;

interface ProfileSettingsProps {
  profile: AccountProfile;
}

export const ProfileSettings = ({ profile }: ProfileSettingsProps) => {
  const providers = useSignInProviders();
  return (
    <section className="settings-section">
      <h3 className="settings-heading">Profile</h3>
      <PhotoRow profile={profile} />
      <NameRow savedName={profile.name} />
      <div className="settings-row">
        <div className="settings-row-text">
          <p className="settings-row-title">Email</p>
          <p className="settings-row-detail">From your sign-in. It can't be changed here.</p>
        </div>
        <p className="settings-row-value">{profile.email}</p>
      </div>
      {providers && providers.length > 0 && (
        <div className="settings-row">
          <p className="settings-row-title">Signed in with</p>
          <p className="settings-row-value">{providers.join(', ')}</p>
        </div>
      )}
    </section>
  );
};

const PhotoRow = ({ profile }: ProfileSettingsProps) => {
  const fileInputReference = useRef<HTMLInputElement>(null);
  const { uploadPhoto, isUploading, problem } = usePhotoUpload();
  return (
    <div className="settings-row">
      <div className="settings-row-text">
        <p className="settings-row-title">Profile photo</p>
        <p className="settings-row-detail">PNG, JPEG or WebP. We crop it to a square.</p>
        {problem && (
          <p className="settings-problem" role="alert">
            {problem}
          </p>
        )}
      </div>
      <div className="settings-row-actions">
        <button
          className="acc-secondary"
          type="button"
          disabled={isUploading}
          onClick={() => fileInputReference.current?.click()}
        >
          <span>{isUploading ? 'Uploading…' : 'Change'}</span>
        </button>
        <Avatar me={profile} size={48} />
        <input
          ref={fileInputReference}
          className="settings-file-input"
          type="file"
          accept={PROFILE_PHOTO_ACCEPT}
          onChange={(changeEvent) => {
            const file = changeEvent.target.files?.[0];
            changeEvent.target.value = '';
            if (file) void uploadPhoto(file);
          }}
        />
      </div>
    </div>
  );
};

const NameRow = ({ savedName }: { savedName: string }) => {
  const fieldID = useId();
  const [draftName, setDraftName] = useState(savedName);
  const { saveName, isSaving, problem } = useNameSave();
  const trimmedName = draftName.trim();
  const isChanged = trimmedName !== savedName.trim() && trimmedName.length > 0;

  const submit = (submitEvent: FormEvent) => {
    submitEvent.preventDefault();
    if (isChanged) void saveName(trimmedName);
  };

  return (
    <form className="settings-row" onSubmit={submit}>
      <div className="settings-row-text">
        <label className="settings-row-title" htmlFor={fieldID}>
          Full name
        </label>
        {problem && (
          <p className="settings-problem" role="alert">
            {problem}
          </p>
        )}
      </div>
      <div className="settings-row-actions">
        {isChanged && (
          <button className="acc-secondary" type="submit" disabled={isSaving}>
            <span>{isSaving ? 'Saving…' : 'Save'}</span>
          </button>
        )}
        <input
          id={fieldID}
          className="settings-field"
          value={draftName}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="name"
          onChange={(changeEvent) => setDraftName(changeEvent.target.value)}
        />
      </div>
    </form>
  );
};
