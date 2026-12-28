import { useNavigate } from '@farm.js/native';

import { AppButton } from './AppButton';
import { PageNotice } from './PageNotice';

interface SignedOutNoticeProps {
  title: string;
  message: string;
}

export const SignedOutNotice = ({ title, message }: SignedOutNoticeProps) => {
  const navigate = useNavigate();
  return (
    <PageNotice title={title} message={message}>
      <AppButton isPrimary label="Sign in" onPress={() => navigate('/account')} />
    </PageNotice>
  );
};
