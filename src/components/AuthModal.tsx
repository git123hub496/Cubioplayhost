import React, { useEffect, useRef, useState } from 'react';
import {
  Lock,
  Key,
  Shield,
  User,
  Check,
  Eye,
  EyeOff,
  AlertCircle,
  Mail,
  ArrowLeft,
  CheckCircle2,
  Send,
  QrCode,
  Camera,
  Upload,
  X,
  RefreshCw,
} from 'lucide-react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  setAccountPassword,
  loginWithAccount,
  loginWithEmailCode,
  createAccountWithPassword,
  sendAccountPasswordResetEmail,
  signInWithGoogleAccount,
  signInWithAppleGameCenterAccount,
  signInWithMicrosoftAccount,
  lookupUsernameEmailStatus,
  getCurrentAccountEmailStatus,
  requestAccountEmailCode,
  verifyAndLinkAccountEmail,
  resetAccountPasswordWithEmailCode,
  getPendingVerifiedResetEmail,
  clearPendingVerifiedResetEmail,
  resetAccountPasswordViaEmailLink,
  consumePendingEmailLinkError,
  consumePendingEmailLinkNotice,
  createQrLoginTicket,
  loginWithQrToken,
  createLocalAccount,
  isCurrentAccountLocal,
  validateNewUsername,
  MAX_USERNAME_LENGTH,
  EmailStatusResult,
  NovaIdLinkStatus,
  NovaIdUserInfo,
  createNovaIdRequestSession,
  pollNovaIdAuthorizationStatus,
  signInWithNovaIdUser,
  createCubioAccountWithNovaId,
  consumePendingNovaIdSetup,
  checkUsernameExists,
  logoutNovaIdSession,
  getCurrentAccountNovaIdStatus,
  getStoredAuthSession,
  linkNovaIdToCurrentAccount,
  unlinkNovaIdFromCurrentAccount,
  consumePendingNovaIdError,
  consumePendingNovaIdNotice,
} from '../services/authService';
import { sounds } from '../services/sound';
import { AvatarConfig } from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { DeleteAccountCard } from './DeleteAccountCard';

interface AuthModalProps {
  initialMode?: 'secure' | 'login' | 'register' | 'local';
  forcedSecure?: boolean;
  onClose?: () => void;
  onAuthenticated?: (avatar?: AvatarConfig) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode = 'secure',
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'secure' | 'login' | 'register' | 'reset' | 'local'>(initialMode);
  const [isLocalActive, setIsLocalActive] = useState(() => isCurrentAccountLocal());
  const [isSignedInActive, setIsSignedInActive] = useState(() =>
    Boolean(getStoredAuthSession()?.authenticated)
  );
  const [novaIdDraft, setNovaIdDraft] = useState<{ requestId: string; url: string }>(() =>
    createNovaIdRequestSession()
  );
  const [novaIdPending, setNovaIdPending] = useState<{
    requestId: string;
    url: string;
    intent: 'login' | 'link';
  } | null>(null);
  const [novaSetupPending, setNovaSetupPending] = useState<{
    user: NovaIdUserInfo;
    suggestedUsername: string;
  } | null>(null);
  const [novaChosenName, setNovaChosenName] = useState('');
  const [novaNameAvailability, setNovaNameAvailability] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [novaNameHint, setNovaNameHint] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');

  // Login OTP state
  const [loginEmailStatus, setLoginEmailStatus] = useState<EmailStatusResult | null>(null);
  const [useOtpLogin, setUseOtpLogin] = useState(false);
  const [otpLoginSent, setOtpLoginSent] = useState(false);
  const [otpLoginCode, setOtpLoginCode] = useState('');

  // Logged-in email & NovaID linking / verification state
  const [currentEmailStatus, setCurrentEmailStatus] = useState<EmailStatusResult | null>(null);
  const [novaIdLinkStatus, setNovaIdLinkStatus] = useState<NovaIdLinkStatus | null>(null);
  const [linkEmailInput, setLinkEmailInput] = useState('');
  const [linkCodeInput, setLinkCodeInput] = useState('');
  const [linkCodeSent, setLinkCodeSent] = useState(false);

  // Password recovery state (logged-in or logged-out)
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetResolvedEmail, setResetResolvedEmail] = useState('');
  const [resetMaskedEmail, setResetMaskedEmail] = useState('');
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showFirebaseLinkReset, setShowFirebaseLinkReset] = useState(false);
  const [firebaseResetEmail, setFirebaseResetEmail] = useState('');

  // QR code login & scanner state
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [qrScannerError, setQrScannerError] = useState<string | null>(null);
  const [secureQrUrl, setSecureQrUrl] = useState<string | null>(null);
  const [secureQrExpiresAt, setSecureQrExpiresAt] = useState<number | null>(null);
  const [secureQrLoading, setSecureQrLoading] = useState(false);

  const qrVideoRef = useRef<HTMLVideoElement | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrStreamRef = useRef<MediaStream | null>(null);
  const qrHandledRef = useRef(false);
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleProgress = (pct: number, label: string) => {
    setProgressPercent(pct);
    setProgressLabel(label);
  };

  const [verifiedResetLinkEmail, setVerifiedResetLinkEmail] = useState(() =>
    getPendingVerifiedResetEmail()
  );

  // Load current logged-in account email & NovaID link status
  const refreshCurrentEmailStatus = async () => {
    const [status, novaStatus] = await Promise.all([
      getCurrentAccountEmailStatus(),
      getCurrentAccountNovaIdStatus(),
    ]);
    setCurrentEmailStatus(status);
    setNovaIdLinkStatus(novaStatus);
    if (status.email && !linkEmailInput) {
      setLinkEmailInput(status.email);
    }
  };

  const applyPendingEmailLinkState = () => {
    const pendingError = consumePendingEmailLinkError() || consumePendingNovaIdError();
    if (pendingError) {
      setErrorMessage(pendingError);
    }
    const pendingNovaNotice = consumePendingNovaIdNotice();
    const pendingNotice = consumePendingEmailLinkNotice() || pendingNovaNotice;
    if (pendingNotice) {
      setSuccessMessage(pendingNotice);
    }
    if (pendingNovaNotice) {
      setMode('secure');
    }
    const pendingReset = getPendingVerifiedResetEmail();
    if (pendingReset) {
      setVerifiedResetLinkEmail(pendingReset);
      setResetResolvedEmail(pendingReset);
      setResetMaskedEmail(pendingReset);
      setResetCodeSent(true);
      setMode('reset');
      setSuccessMessage(`Verified ${pendingReset} via email link. Enter your new password below.`);
    }
  };

  const loadPendingNovaSetup = async () => {
    const pendingSetup = await consumePendingNovaIdSetup();
    if (pendingSetup) {
      setErrorMessage(null);
      setSuccessMessage(null);
      setNovaSetupPending(pendingSetup);
      setNovaChosenName(pendingSetup.suggestedUsername);
    }
  };

  useEffect(() => {
    applyPendingEmailLinkState();
    void loadPendingNovaSetup();
    const onNovaSetupReady = () => {
      void loadPendingNovaSetup();
    };
    window.addEventListener('cag_novaid_setup_ready', onNovaSetupReady);
    return () => window.removeEventListener('cag_novaid_setup_ready', onNovaSetupReady);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mode === 'secure') {
      void refreshCurrentEmailStatus();
    }
    const onAuthChanged = () => {
      setIsLocalActive(isCurrentAccountLocal());
      setIsSignedInActive(Boolean(getStoredAuthSession()?.authenticated));
      applyPendingEmailLinkState();
      if (mode === 'secure') {
        void refreshCurrentEmailStatus();
      }
    };
    window.addEventListener('cag_auth_changed', onAuthChanged);
    return () => window.removeEventListener('cag_auth_changed', onAuthChanged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Debounced lookup on login username to detect linked email for one-time code option
  useEffect(() => {
    if (mode !== 'login') return;
    const trimmed = username.trim();
    if (trimmed.length < 2) {
      setLoginEmailStatus(null);
      setUseOtpLogin(false);
      setOtpLoginSent(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const status = await lookupUsernameEmailStatus(trimmed);
      if (!cancelled) {
        setLoginEmailStatus(status);
        if (!status.hasEmail) {
          setUseOtpLogin(false);
          setOtpLoginSent(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, mode]);

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (password.length < 4) {
      setErrorMessage('Password must be at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(10);
    setProgressLabel('Preparing security update...');
    sounds.playClick();

    const res = await setAccountPassword(password, handleProgress);

    if (!res.success) {
      setIsSubmitting(false);
      setProgressPercent(0);
      setErrorMessage(res.error || 'Failed to set password.');
    } else {
      setProgressPercent(100);
      setProgressLabel('Account secured!');
      setSuccessMessage('Password saved to Firebase. Account secured.');
      setTimeout(() => {
        setIsSubmitting(false);
        onAuthenticated?.(res.profile?.avatar);
        onClose?.();
      }, 450);
    }
  };

  const handleSendEmailVerificationCode = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!linkEmailInput.trim()) {
      setErrorMessage('Please enter an email address to link and verify.');
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(40);
    setProgressLabel('Sending verification code...');
    sounds.playClick();

    const res = await requestAccountEmailCode(
      linkEmailInput.trim(),
      'verify_email',
      currentEmailStatus?.username
    );
    setIsSubmitting(false);
    setProgressPercent(0);

    if (!res.success) {
      setErrorMessage(res.error || 'Could not send verification code.');
    } else if (res.deliveryMethod === 'firebase_link') {
      setLinkCodeSent(false);
      setSuccessMessage(
        `Verification link sent to ${linkEmailInput.trim()}. Open the link in your email to verify automatically.`
      );
    } else {
      setLinkCodeSent(true);
      setSuccessMessage('Verification code sent. Check your inbox and enter the 6-digit code below.');
    }
  };

  const handleVerifyAndLinkEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!linkEmailInput.trim() || !linkCodeInput.trim()) {
      setErrorMessage('Enter both your email address and the 6-digit verification code.');
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(50);
    setProgressLabel('Verifying email...');
    sounds.playClick();

    const res = await verifyAndLinkAccountEmail(linkEmailInput, linkCodeInput);
    setIsSubmitting(false);
    setProgressPercent(0);

    if (!res.success) {
      setErrorMessage(res.error || 'Email verification failed.');
    } else {
      setLinkCodeSent(false);
      setLinkCodeInput('');
      setSuccessMessage(`Email ${res.email} is now verified and linked to your account.`);
      await refreshCurrentEmailStatus();
    }
  };

  const handleSendOtpLoginCode = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!loginEmailStatus?.hasEmail || !loginEmailStatus.email) {
      setErrorMessage('This username does not have a linked email.');
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(35);
    setProgressLabel('Sending one-time verification code...');
    sounds.playClick();

    const res = await requestAccountEmailCode(
      loginEmailStatus.email,
      'login_code',
      loginEmailStatus.username || username.trim()
    );
    setIsSubmitting(false);
    setProgressPercent(0);

    if (!res.success) {
      setErrorMessage(res.error || 'Failed to send one-time verification code.');
    } else if (res.deliveryMethod === 'firebase_link') {
      setOtpLoginSent(false);
      setSuccessMessage(
        `One-time sign-in link sent to ${loginEmailStatus.maskedEmail || 'your linked email'}. Open the link in your email to sign in.`
      );
    } else {
      setOtpLoginSent(true);
      setSuccessMessage(
        `One-time verification code sent to ${loginEmailStatus.maskedEmail || 'your linked email'}.`
      );
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!username.trim()) {
      setErrorMessage('Please enter your username.');
      return;
    }

    if (useOtpLogin) {
      if (!otpLoginCode.trim()) {
        setErrorMessage('Please enter the 6-digit verification code sent to your email.');
        return;
      }
      setIsSubmitting(true);
      setProgressPercent(10);
      setProgressLabel('Verifying one-time code...');
      sounds.playClick();

      const res = await loginWithEmailCode(username, otpLoginCode, handleProgress);
      if (!res.success) {
        setIsSubmitting(false);
        setProgressPercent(0);
        setErrorMessage(res.error || 'One-time code sign-in failed.');
      } else {
        setProgressPercent(100);
        setProgressLabel('Signed in!');
        setSuccessMessage('Logged in with one-time verification code.');
        setTimeout(() => {
          setIsSubmitting(false);
          onAuthenticated?.(res.profile?.avatar);
          onClose?.();
        }, 320);
      }
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(8);
    setProgressLabel('Starting login...');
    sounds.playClick();

    const res = await loginWithAccount(username, password, handleProgress);

    if (!res.success) {
      setIsSubmitting(false);
      setProgressPercent(0);
      if (res.requiresPasswordSetup) {
        setMode('secure');
        setErrorMessage('Secure your account! Add a password now.');
      } else {
        setErrorMessage(res.error || 'Login failed.');
      }
    } else {
      setProgressPercent(100);
      setProgressLabel('Signed in!');
      setSuccessMessage('Logged in successfully.');
      setTimeout(() => {
        setIsSubmitting(false);
        onAuthenticated?.(res.profile?.avatar);
        onClose?.();
      }, 320);
    }
  };

  const handleCreateLocalAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const usernameErr = validateNewUsername(username);
    if (usernameErr) {
      setErrorMessage(usernameErr);
      return;
    }

    sounds.playClick();
    const res = createLocalAccount(username);
    if (!res.success) {
      setErrorMessage(res.error || 'Could not create local account.');
      return;
    }

    setSuccessMessage('Local account created! Saved to browser storage only.');
    setTimeout(() => {
      onAuthenticated?.(res.profile?.avatar);
      onClose?.();
    }, 220);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const usernameErr = validateNewUsername(username);
    if (usernameErr) {
      setErrorMessage(usernameErr);
      return;
    }
    if (password.length < 4) {
      setErrorMessage('Password must be at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(10);
    setProgressLabel('Starting registration...');
    sounds.playClick();

    const res = await createAccountWithPassword(username, password, handleProgress);

    if (!res.success) {
      setIsSubmitting(false);
      setProgressPercent(0);
      setErrorMessage(res.error || 'Failed to create account.');
    } else {
      setProgressPercent(100);
      setProgressLabel('Account created!');
      setSuccessMessage('Account created and secured with password.');
      setTimeout(() => {
        setIsSubmitting(false);
        onAuthenticated?.(res.profile?.avatar);
        onClose?.();
      }, 400);
    }
  };

  const handleSendRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmed = resetIdentifier.trim();
    if (!trimmed) {
      setErrorMessage('Please enter your username or verified email address.');
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(28);
    setProgressLabel('Looking up verified email...');
    sounds.playClick();

    const status = await lookupUsernameEmailStatus(trimmed);
    if (!status.found) {
      setIsSubmitting(false);
      setProgressPercent(0);
      setErrorMessage('No account was found for that username or email.');
      return;
    }
    if (!status.hasEmail || !status.email || !status.emailVerified) {
      setIsSubmitting(false);
      setProgressPercent(0);
      setErrorMessage(
        'This account does not have a verified email linked yet. Add and verify an email in Set Password first.'
      );
      return;
    }

    setProgressPercent(60);
    setProgressLabel('Sending recovery code...');
    const reqRes = await requestAccountEmailCode(status.email, 'password_reset', status.username);
    setIsSubmitting(false);
    setProgressPercent(0);

    if (!reqRes.success) {
      setErrorMessage(reqRes.error || 'Failed to send recovery code.');
    } else if (reqRes.deliveryMethod === 'firebase_link') {
      setResetResolvedEmail(status.email);
      setResetMaskedEmail(status.maskedEmail || status.email);
      setResetCodeSent(false);
      setSuccessMessage(
        `Recovery link sent to ${status.maskedEmail || 'your verified email'}. Open the link in your email to choose a new password.`
      );
    } else {
      setResetResolvedEmail(status.email);
      setResetMaskedEmail(status.maskedEmail || status.email);
      setResetCodeSent(true);
      setSuccessMessage(
        `6-digit recovery code sent to ${status.maskedEmail || 'your verified email'}. Enter it below with a new password.`
      );
    }
  };

  const handleConfirmResetWithCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!verifiedResetLinkEmail && !resetCode.trim()) {
      setErrorMessage('Enter the 6-digit verification code from your email.');
      return;
    }
    if (resetNewPassword.length < 4) {
      setErrorMessage('New password must be at least 4 characters.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(55);
    setProgressLabel(verifiedResetLinkEmail ? 'Updating password...' : 'Verifying code and updating password...');
    sounds.playClick();

    const res = verifiedResetLinkEmail
      ? await resetAccountPasswordViaEmailLink(resetNewPassword)
      : await resetAccountPasswordWithEmailCode(
          resetIdentifier.trim() || resetResolvedEmail,
          resetCode.trim(),
          resetNewPassword
        );

    setIsSubmitting(false);
    setProgressPercent(0);

    if (!res.success) {
      setErrorMessage(res.error || 'Password recovery failed.');
    } else {
      setSuccessMessage('Password updated successfully. You can now sign in with your new password.');
      setVerifiedResetLinkEmail('');
      clearPendingVerifiedResetEmail();
      setResetCodeSent(false);
      setResetCode('');
      setResetNewPassword('');
      setResetConfirmPassword('');
      setTimeout(() => {
        setMode('login');
      }, 900);
    }
  };

  const handleFirebasePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!firebaseResetEmail.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(35);
    setProgressLabel('Sending Firebase reset link...');
    sounds.playClick();

    const res = await sendAccountPasswordResetEmail(firebaseResetEmail);
    setIsSubmitting(false);
    setProgressPercent(0);

    if (!res.success) {
      setErrorMessage(res.error || 'Failed to send password reset email.');
    } else {
      setSuccessMessage(
        `If a Firebase login exists for ${firebaseResetEmail.trim()}, a password reset email has been sent.`
      );
    }
  };

  const handleFederatedSignIn = async (provider: 'google' | 'apple' | 'microsoft') => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    setProgressPercent(10);
    setProgressLabel('Opening sign-in...');
    sounds.playClick();

    const res =
      provider === 'google'
        ? await signInWithGoogleAccount(handleProgress)
        : provider === 'apple'
          ? await signInWithAppleGameCenterAccount(handleProgress)
          : await signInWithMicrosoftAccount(handleProgress);

    const providerLabel =
      provider === 'google' ? 'Google' : provider === 'apple' ? 'Apple Game Center' : 'Microsoft';

    if (!res.success) {
      setIsSubmitting(false);
      setProgressPercent(0);
      setErrorMessage(res.error || `${providerLabel} sign-in failed.`);
    } else {
      setProgressPercent(100);
      setProgressLabel(`Signed in with ${providerLabel}!`);
      setSuccessMessage(`Signed in with ${providerLabel}.`);
      setTimeout(() => {
        setIsSubmitting(false);
        onAuthenticated?.(res.profile?.avatar);
        onClose?.();
      }, 320);
    }
  };

  const startNovaIdPollingClick = (intent: 'login' | 'link' = 'login') => {
    sounds.playClick();
    setErrorMessage(null);
    setSuccessMessage(null);
    const session = novaIdDraft;
    setNovaIdPending({
      requestId: session.requestId,
      url: session.url,
      intent,
    });
    setNovaIdDraft(createNovaIdRequestSession());
  };

  useEffect(() => {
    if (!novaIdPending) return;
    let cancelled = false;
    let pollInFlight = false;
    const { requestId, intent } = novaIdPending;

    const runPoll = async () => {
      if (cancelled || pollInFlight) return;
      pollInFlight = true;
      try {
        const res = await pollNovaIdAuthorizationStatus(requestId);
        if (cancelled) return;

        if (res.status === 'pending') {
          return;
        }

        if (res.status === 'denied') {
          cancelled = true;
          setNovaIdPending(null);
          setErrorMessage('NovaID access was declined.');
          return;
        }

        if (res.status === 'error') {
          cancelled = true;
          setNovaIdPending(null);
          setErrorMessage(res.error || 'NovaID verification failed.');
          return;
        }

        if (res.status === 'approved') {
          cancelled = true;
          setNovaIdPending(null);
          setErrorMessage(null);
          setSuccessMessage(null);
          setIsSubmitting(true);
          setProgressPercent(40);
          setProgressLabel(
            intent === 'link' ? 'Linking NovaID to account...' : 'Signing in with NovaID...'
          );

          if (intent === 'link') {
            const linked = await linkNovaIdToCurrentAccount(res.user, handleProgress);
            if (!linked.success) {
              setIsSubmitting(false);
              setProgressPercent(0);
              setErrorMessage(linked.error || 'Could not link NovaID to this account.');
              return;
            }
            if (linked.status) {
              setNovaIdLinkStatus(linked.status);
            }
            setIsSubmitting(false);
            setProgressPercent(100);
            setProgressLabel('NovaID linked!');
            setSuccessMessage(
              `Added NovaID @${res.user.username} to your account. You can now sign in with NovaID.`
            );
            return;
          }

          const signInResult = await signInWithNovaIdUser(res.user, handleProgress);
          if (signInResult.needsAccountSetup) {
            setIsSubmitting(false);
            setProgressPercent(0);
            setErrorMessage(null);
            setSuccessMessage(null);
            const suggested = signInResult.suggestedUsername || '';
            setNovaSetupPending({
              user: res.user,
              suggestedUsername: suggested,
            });
            setNovaChosenName(suggested);
            return;
          }
          if (!signInResult.success) {
            setIsSubmitting(false);
            setProgressPercent(0);
            setErrorMessage(signInResult.error || 'NovaID sign-in failed.');
            return;
          }
          setProgressPercent(100);
          setProgressLabel('Signed in with NovaID!');
          setSuccessMessage('Signed in with NovaID.');
          setTimeout(() => {
            setIsSubmitting(false);
            onAuthenticated?.(signInResult.profile?.avatar);
            onClose?.();
          }, 320);
        }
      } finally {
        pollInFlight = false;
      }
    };

    const timer = window.setInterval(() => {
      void runPoll();
    }, 1500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [novaIdPending]);

  const handleUnlinkNovaId = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    setProgressPercent(45);
    setProgressLabel('Unlinking NovaID...');
    sounds.playClick();

    const res = await unlinkNovaIdFromCurrentAccount();
    setIsSubmitting(false);
    setProgressPercent(0);
    if (!res.success) {
      setErrorMessage(res.error || 'Could not unlink NovaID.');
    } else {
      setNovaIdLinkStatus({ linked: false });
      setSuccessMessage('NovaID unlinked from this account.');
    }
  };

  // Live validation + availability check for choosing a new Cubio name with NovaID
  useEffect(() => {
    if (!novaSetupPending) {
      setNovaNameAvailability('idle');
      setNovaNameHint(null);
      return;
    }

    const trimmed = novaChosenName.trim();
    if (!trimmed) {
      setNovaNameAvailability('idle');
      setNovaNameHint(null);
      return;
    }

    const validationErr = validateNewUsername(trimmed);
    if (validationErr) {
      setNovaNameAvailability('invalid');
      setNovaNameHint(validationErr);
      return;
    }

    let cancelled = false;
    setNovaNameAvailability('checking');
    setNovaNameHint('Checking name availability...');

    const timer = window.setTimeout(async () => {
      const taken = await checkUsernameExists(trimmed);
      if (cancelled) return;
      if (taken) {
        setNovaNameAvailability('taken');
        setNovaNameHint('That Cubio name is already taken. Try a different name.');
      } else {
        setNovaNameAvailability('available');
        setNovaNameHint('Name is available.');
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [novaChosenName, novaSetupPending]);

  const handleCreateNovaCubioAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaSetupPending) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    const validationErr = validateNewUsername(novaChosenName);
    if (validationErr) {
      setErrorMessage(validationErr);
      return;
    }

    setIsSubmitting(true);
    setProgressPercent(15);
    setProgressLabel('Creating your Cubio account...');
    sounds.playClick();

    const res = await createCubioAccountWithNovaId(
      novaSetupPending.user,
      novaChosenName,
      handleProgress
    );

    if (!res.success) {
      setIsSubmitting(false);
      setProgressPercent(0);
      if (res.error && res.error.toLowerCase().includes('already taken')) {
        setNovaNameAvailability('taken');
        setNovaNameHint('That Cubio name is already taken. Try a different name.');
      }
      setErrorMessage(res.error || 'Could not create Cubio account.');
      return;
    }

    setProgressPercent(100);
    setProgressLabel('Account created!');
    setSuccessMessage(`Welcome to Cubio, ${res.profile?.name || novaChosenName.trim()}.`);
    setNovaSetupPending(null);
    setTimeout(() => {
      setIsSubmitting(false);
      onAuthenticated?.(res.profile?.avatar);
      onClose?.();
    }, 320);
  };

  const stopQrCamera = () => {
    if (qrStreamRef.current) {
      qrStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      qrStreamRef.current = null;
    }
    if (qrVideoRef.current) {
      try {
        qrVideoRef.current.srcObject = null;
      } catch {}
    }
  };

  const processScannedQrText = async (rawText: string) => {
    if (qrHandledRef.current) return;
    qrHandledRef.current = true;
    stopQrCamera();
    setQrScannerOpen(false);
    setQrScannerError(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    setProgressPercent(12);
    setProgressLabel('Verifying scanned QR code...');
    sounds.playClick();

    const res = await loginWithQrToken(rawText, handleProgress);
    if (!res.success) {
      setIsSubmitting(false);
      setProgressPercent(0);
      qrHandledRef.current = false;
      setErrorMessage(res.error || 'Could not log in with QR code.');
      return;
    }

    setProgressPercent(100);
    setProgressLabel('Signed in with QR code!');
    setSuccessMessage(`Signed in as ${res.profile?.name || 'Player'}.`);
    setTimeout(() => {
      setIsSubmitting(false);
      onAuthenticated?.(res.profile?.avatar);
      onClose?.();
    }, 320);
  };

  useEffect(() => {
    if (!qrScannerOpen || mode !== 'login') {
      stopQrCamera();
      return;
    }

    let cancelled = false;
    let intervalId: number | null = null;
    qrHandledRef.current = false;
    setQrScannerError(null);

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setQrScannerError('Camera access is not available here. Upload a QR code image below instead.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        qrStreamRef.current = stream;
        if (qrVideoRef.current) {
          qrVideoRef.current.srcObject = stream;
          await qrVideoRef.current.play().catch(() => {});
        }

        const BarcodeDetCtor = (window as unknown as {
          BarcodeDetector?: new (opts?: { formats?: string[] }) => {
            detect: (src: CanvasImageSource) => Promise<Array<{ rawValue?: string }>>;
          };
        }).BarcodeDetector;
        const detector = BarcodeDetCtor ? new BarcodeDetCtor({ formats: ['qr_code'] }) : null;

        intervalId = window.setInterval(async () => {
          if (cancelled || qrHandledRef.current) return;
          const video = qrVideoRef.current;
          const canvas = qrCanvasRef.current;
          if (!video || !canvas || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
            return;
          }

          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

          try {
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, canvas.width, canvas.height, {
              inversionAttempts: 'dontInvert',
            });
            if (code?.data) {
              void processScannedQrText(code.data);
              return;
            }
          } catch {}

          if (detector) {
            try {
              const hits = await detector.detect(canvas);
              const val = hits?.[0]?.rawValue;
              if (val) {
                void processScannedQrText(val);
              }
            } catch {}
          }
        }, 160);
      } catch {
        if (!cancelled) {
          setQrScannerError('Camera permission denied or unavailable. Upload a QR code image below instead.');
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (intervalId !== null) window.clearInterval(intervalId);
      stopQrCamera();
    };
  }, [qrScannerOpen, mode]);

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setQrScannerError(null);
    setErrorMessage(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid QR image.'));
        el.src = dataUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        setQrScannerError('Could not inspect uploaded image.');
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imgData.data, canvas.width, canvas.height, {
        inversionAttempts: 'attemptBoth',
      });

      if (!decoded?.data) {
        setQrScannerError('No QR code found in that image. Make sure the full QR code is visible.');
        return;
      }

      qrHandledRef.current = false;
      await processScannedQrText(decoded.data);
    } catch (err) {
      setQrScannerError(err instanceof Error ? err.message : 'Failed to decode QR image.');
    }
  };

  const handleGenerateSecureQr = async () => {
    sounds.playClick();
    setSecureQrLoading(true);
    setErrorMessage(null);
    try {
      const ticket = await createQrLoginTicket();
      const dataUrl = await QRCode.toDataURL(ticket.qrPayload, {
        width: 220,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      setSecureQrUrl(dataUrl);
      setSecureQrExpiresAt(ticket.expiresAtMs);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not create QR code.');
    } finally {
      setSecureQrLoading(false);
    }
  };

  const googleButtonBlock = (
    <div className="space-y-2.5 pt-1">
      <div className="flex items-center gap-3 pb-0.5">
        <div className="h-px flex-1 bg-slate-400/30 dark:bg-white/15" />
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          or
        </span>
        <div className="h-px flex-1 bg-slate-400/30 dark:bg-white/15" />
      </div>

      <a
        href={novaIdDraft.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => startNovaIdPollingClick('login')}
        aria-disabled={isSubmitting || Boolean(novaIdPending)}
        className={`w-full py-2.5 px-4 rounded-2xl backdrop-blur-2xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/25 text-slate-800 dark:text-white font-bold text-xs shadow-sm transition cursor-pointer flex items-center justify-center gap-2.5 ${
          isSubmitting || Boolean(novaIdPending) ? 'opacity-50 pointer-events-none' : ''
        }`}
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="2.5"
            y="2.5"
            width="19"
            height="19"
            rx="5.5"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M8 16.5V7.5L16 16.5V7.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>Sign in with NovaID</span>
      </a>

      <button
        type="button"
        onClick={() => handleFederatedSignIn('google')}
        disabled={isSubmitting}
        className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/75 hover:bg-white/95 dark:bg-white/10 dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-800 dark:text-white font-bold text-xs shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2.5"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.22 1.15-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.05 21.18 7.21 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.03 14c-.25-.72-.39-1.49-.39-2.3s.14-1.58.39-2.3V6.26H1.02A11.98 11.98 0 0 0 0 11.7c0 1.93.46 3.76 1.02 5.44L5.03 14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.82 1.02 6.86L5.03 10c.98-2.95 3.73-5.25 6.97-5.25Z"
          />
        </svg>
        <span>Sign in with Google</span>
      </button>

      <button
        type="button"
        onClick={() => handleFederatedSignIn('apple')}
        disabled={isSubmitting}
        className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/75 hover:bg-white/95 dark:bg-white/10 dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-800 dark:text-white font-bold text-xs shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2.5"
      >
        <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
        </svg>
        <span>Sign in with Apple Game Center</span>
      </button>

      <button
        type="button"
        onClick={() => handleFederatedSignIn('microsoft')}
        disabled={isSubmitting}
        className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/75 hover:bg-white/95 dark:bg-white/10 dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-800 dark:text-white font-bold text-xs shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2.5"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#F25022" d="M1 1h10.5v10.5H1z" />
          <path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z" />
          <path fill="#00A4EF" d="M1 12.5h10.5V23H1z" />
          <path fill="#FFB900" d="M12.5 12.5H23V23H12.5z" />
        </svg>
        <span>Sign in with Microsoft</span>
      </button>
    </div>
  );

  return (
    <FullScreenGlassShell
      title="Account & Security"
      subtitle="Sign in with password or one-time email verification code, link and verify your email, or recover your password."
      icon={<Shield className="w-5 h-5 text-indigo-600 dark:text-indigo-300" />}
      onBack={onClose}
      backLabel="Back"
      zIndexClass="z-70"
      maxWidthClass="max-w-lg"
    >
      <div className="p-6 sm:p-8 rounded-3xl backdrop-blur-2xl bg-white/60 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 shadow-xl space-y-5">
        {/* Mode Switcher Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/15">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setMode('login');
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            className={`py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              mode === 'login' || mode === 'reset'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/10'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setMode('register');
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            className={`py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              mode === 'register'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/10'
            }`}
          >
            New Account
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setMode('secure');
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            className={`py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              mode === 'secure'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/10'
            }`}
          >
            Security & Email
          </button>
        </div>

        {/* Status Notices */}
        {errorMessage && (
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-rose-500/15 border border-rose-400/50 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isSubmitting && (
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/75 dark:border-white/20 space-y-2 shadow-sm">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-800 dark:text-slate-100">
              <span>{progressLabel || 'Working...'}</span>
              <span className="font-mono tabular-nums">{Math.round(progressPercent)}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full backdrop-blur-md bg-slate-900/10 dark:bg-white/10 border border-white/60 dark:border-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 transition-all duration-300 ease-out"
                style={{ width: `${Math.max(6, Math.min(100, progressPercent))}%` }}
              />
            </div>
          </div>
        )}

        {successMessage && (
          <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {novaIdPending && (
          <div className="p-4 rounded-2xl backdrop-blur-2xl bg-white/45 dark:bg-white/10 border border-white/80 dark:border-white/25 shadow-sm space-y-3">
            <div className="flex items-start gap-2.5">
              <RefreshCw className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5 animate-spin" />
              <div className="space-y-1 min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white leading-relaxed">
                  Waiting for NovaID approval... Approve in NovaID, then return to this tab.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={novaIdPending.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 px-3 rounded-xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/25 text-slate-800 dark:text-white font-bold text-xs text-center transition"
              >
                Open NovaID Again
              </a>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setNovaIdPending(null);
                }}
                className="py-2 px-3.5 rounded-xl backdrop-blur-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-800 dark:text-rose-200 font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {novaSetupPending ? (
          <form
            onSubmit={handleCreateNovaCubioAccount}
            className="p-5 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.08] border border-white/80 dark:border-white/25 shadow-lg space-y-4"
          >
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/75 dark:border-white/20 text-[11px] font-bold text-slate-800 dark:text-slate-100">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300 shrink-0" />
                <span>NovaID @{novaSetupPending.user.username} verified</span>
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                Make Your Cubio Account
              </h3>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                Choose your Cubio account name. It starts with your NovaID name so you can keep it or type your own.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                Cubio Account Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={novaChosenName}
                  onChange={(e) => {
                    setNovaChosenName(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  maxLength={MAX_USERNAME_LENGTH}
                  placeholder="Enter your Cubio name (2-14 chars)"
                  autoFocus
                  required
                  className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-slate-900/55 border border-white/85 dark:border-white/25 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs font-semibold outline-none transition pl-9"
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>

              {novaNameHint && (
                <p
                  className={`text-[11px] font-semibold ${
                    novaNameAvailability === 'available'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : novaNameAvailability === 'taken' || novaNameAvailability === 'invalid'
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {novaNameHint}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  sounds.playClick();
                  setNovaSetupPending(null);
                  setNovaChosenName('');
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  void logoutNovaIdSession();
                }}
                className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/50 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-700 dark:text-slate-200 font-bold text-xs transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  novaNameAvailability === 'checking' ||
                  novaNameAvailability === 'taken' ||
                  novaNameAvailability === 'invalid' ||
                  novaChosenName.trim().length < 2
                }
                className="flex-1 py-3 px-4 rounded-2xl backdrop-blur-xl bg-indigo-600/90 hover:bg-indigo-500 border border-white/30 text-white font-black text-xs shadow-lg transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Creating Account...' : 'Create Cubio Account'}</span>
              </button>
            </div>
          </form>
        ) : (
        <>
        {/* Mode: Secure Account / Email Verification / Password */}
        {mode === 'secure' && (
          <div className="space-y-5">
            {isLocalActive && (
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-amber-500/15 border border-amber-400/45 text-xs text-slate-800 dark:text-amber-100 leading-relaxed space-y-1.5">
                <div className="font-black text-slate-900 dark:text-white">
                  Local Account Active (Browser Storage Only)
                </div>
                <p>
                  This account is stored only in your browser. Your maps cannot publish to the cloud, nobody else can play them, and World Records are disabled. Open Settings to make this account public later.
                </p>
              </div>
            )}
            {/* Link & Verify Email Card */}
            <form
              onSubmit={handleVerifyAndLinkEmail}
              className="p-4 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.06] border border-white/80 dark:border-white/15 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    Link & Verify Recovery Email
                  </span>
                </div>
                {currentEmailStatus?.emailVerified ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-800 dark:text-emerald-200 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    Verified
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-800 dark:text-amber-200 text-[10px] font-bold">
                    Not verified
                  </span>
                )}
              </div>

              <div className="p-3 rounded-2xl backdrop-blur-xl bg-sky-500/10 dark:bg-sky-500/15 border border-sky-400/35 text-xs font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                The Account{' '}
                <span className="font-black text-sky-700 dark:text-sky-200">
                  {currentEmailStatus?.username || 'Player'}
                </span>{' '}
                would like to make{' '}
                <span className="font-black text-sky-700 dark:text-sky-200 break-all">
                  {linkEmailInput.trim() || currentEmailStatus?.email || 'your email'}
                </span>{' '}
                the verification email.
              </div>

              <div className="flex gap-2">
                <input
                  type="email"
                  value={linkEmailInput}
                  onChange={(e) => setLinkEmailInput(e.target.value)}
                  placeholder="you@example.com"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition"
                />
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSendEmailVerificationCode}
                  className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow transition cursor-pointer disabled:opacity-50 shrink-0 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{linkCodeSent ? 'Resend' : 'Send Code'}</span>
                </button>
              </div>

              {linkCodeSent && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={linkCodeInput}
                    onChange={(e) => setLinkCodeInput(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs font-mono tracking-widest outline-none transition"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow transition cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    Verify Email
                  </button>
                </div>
              )}

              {currentEmailStatus?.emailVerified && currentEmailStatus.email && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setErrorMessage(null);
                    setSuccessMessage(null);
                    setResetIdentifier(currentEmailStatus.username || currentEmailStatus.email || '');
                    setResetResolvedEmail(currentEmailStatus.email || '');
                    setResetMaskedEmail(currentEmailStatus.maskedEmail || currentEmailStatus.email || '');
                    setResetCodeSent(false);
                    setMode('reset');
                  }}
                  className="w-full py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-indigo-700 dark:text-indigo-200 font-bold text-xs transition cursor-pointer"
                >
                  Recover / Reset Password via Verified Email ({currentEmailStatus.maskedEmail})
                </button>
              )}
            </form>

            {/* Link NovaID to Existing Account Card */}
            <div className="p-4 rounded-2xl backdrop-blur-2xl bg-white/45 dark:bg-white/[0.06] border border-white/80 dark:border-white/20 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-300" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect
                      x="2.5"
                      y="2.5"
                      width="19"
                      height="19"
                      rx="5.5"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                    <path
                      d="M8 16.5V7.5L16 16.5V7.5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    NovaID Linked Sign-In
                  </span>
                </div>
                {novaIdLinkStatus?.linked ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl backdrop-blur-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-800 dark:text-emerald-200 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    Linked
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200 text-[10px] font-bold">
                    Not linked
                  </span>
                )}
              </div>

              {!isSignedInActive ? (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Sign in to an existing Cubio account first, then return to Security &amp; Email to add a NovaID to it.
                </p>
              ) : isLocalActive ? (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Local accounts cannot link a NovaID. Sign in to a cloud account or convert this account to cloud first.
                </p>
              ) : novaIdLinkStatus?.linked ? (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] border border-white/75 dark:border-white/15 text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                    Linked to NovaID{' '}
                    <span className="font-black text-indigo-700 dark:text-indigo-200">
                      @{novaIdLinkStatus.novaidUsername}
                    </span>
                    {novaIdLinkStatus.novaidDisplayName &&
                    novaIdLinkStatus.novaidDisplayName !== novaIdLinkStatus.novaidUsername
                      ? ` (${novaIdLinkStatus.novaidDisplayName})`
                      : ''}
                    . Signing in with NovaID will open this account.
                  </div>
                  <div className="flex gap-2">
                    <a
                      href={novaIdDraft.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => startNovaIdPollingClick('link')}
                      aria-disabled={isSubmitting || Boolean(novaIdPending)}
                      className={`flex-1 py-2.5 px-3 rounded-2xl backdrop-blur-2xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-slate-800 dark:text-white font-bold text-xs shadow-sm transition cursor-pointer text-center ${
                        isSubmitting || Boolean(novaIdPending) ? 'opacity-50 pointer-events-none' : ''
                      }`}
                    >
                      Change Linked NovaID
                    </a>
                    <button
                      type="button"
                      disabled={isSubmitting || Boolean(novaIdPending)}
                      onClick={() => void handleUnlinkNovaId()}
                      className="py-2.5 px-3.5 rounded-2xl backdrop-blur-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-800 dark:text-rose-200 font-bold text-xs transition cursor-pointer disabled:opacity-50"
                    >
                      Unlink
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Add a NovaID to this existing account so you can sign into it using NovaID without losing your maps or profile.
                  </p>
                  <a
                    href={novaIdDraft.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => startNovaIdPollingClick('link')}
                    aria-disabled={isSubmitting || Boolean(novaIdPending)}
                    className={`w-full py-2.5 px-4 rounded-2xl backdrop-blur-2xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/25 text-slate-800 dark:text-white font-bold text-xs shadow-sm transition cursor-pointer flex items-center justify-center gap-2 ${
                      isSubmitting || Boolean(novaIdPending) ? 'opacity-50 pointer-events-none' : ''
                    }`}
                  >
                    <Key className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                    <span>Add NovaID to This Account</span>
                  </a>
                </div>
              )}
            </div>

            {/* Set Password Form */}
            <form onSubmit={handleSetPassword} className="space-y-4">
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-indigo-500/10 dark:bg-indigo-500/20 border border-indigo-400/35 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                <span className="font-bold text-slate-900 dark:text-white block mb-1">
                  Set or Update Account Password
                </span>
                To protect your maps and created items across devices, save a password to your account.
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Create Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter a secure password"
                      required
                      className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Confirm Password
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    required
                    className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-2xl backdrop-blur-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Saving...' : 'Save Password & Secure Account'}</span>
              </button>

              {onClose && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    onClose();
                  }}
                  className="w-full py-2.5 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white font-bold text-xs transition cursor-pointer"
                >
                  Done
                </button>
              )}
            </form>

            {/* Device Login QR Generator Card */}
            <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.06] border border-white/80 dark:border-white/15 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    Device Login QR Code
                  </span>
                </div>
                {secureQrUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setSecureQrUrl(null);
                      setSecureQrExpiresAt(null);
                    }}
                    className="text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Hide
                  </button>
                )}
              </div>

              {secureQrUrl ? (
                <div className="flex flex-col items-center gap-2.5 p-3 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/10 border border-white/85 dark:border-white/20">
                  <img
                    src={secureQrUrl}
                    alt="Device Login QR Code"
                    className="w-44 h-44 rounded-xl shadow bg-white p-1.5"
                  />
                  <div className="text-[11px] text-center text-slate-600 dark:text-slate-300 font-semibold">
                    Single-use code valid for 5 minutes
                    {secureQrExpiresAt
                      ? ` (until ${new Date(secureQrExpiresAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })})`
                      : ''}
                    . Scan from the Log In screen on another device.
                  </div>
                  <button
                    type="button"
                    disabled={secureQrLoading}
                    onClick={handleGenerateSecureQr}
                    className="w-full py-2 px-3 rounded-xl backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 border border-white/85 dark:border-white/20 text-indigo-700 dark:text-indigo-200 text-xs font-bold transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${secureQrLoading ? 'animate-spin' : ''}`} />
                    <span>{secureQrLoading ? 'Generating...' : 'Refresh QR Code'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Generate a temporary one-time QR code to sign in to this account on another device.
                  </p>
                  <button
                    type="button"
                    disabled={secureQrLoading}
                    onClick={handleGenerateSecureQr}
                    className="w-full py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-indigo-700 dark:text-indigo-200 text-xs font-bold transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>{secureQrLoading ? 'Generating QR Code...' : 'Generate Login QR Code'}</span>
                  </button>
                </div>
              )}
            </div>

            {isSignedInActive && <DeleteAccountCard onDeleted={onClose} />}
          </div>
        )}

        {/* Mode: Login */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Username
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Your account username"
                    required
                    className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition pl-9"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>
              </div>

              {loginEmailStatus?.hasEmail && (
                <div className="p-3 rounded-2xl backdrop-blur-xl bg-sky-500/12 dark:bg-sky-500/18 border border-sky-400/40 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-800 dark:text-sky-100 truncate">
                      Linked email: {loginEmailStatus.maskedEmail}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setErrorMessage(null);
                      setSuccessMessage(null);
                      setUseOtpLogin((prev) => !prev);
                    }}
                    className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 border border-white/80 dark:border-white/20 text-[11px] font-bold text-indigo-700 dark:text-indigo-200 transition cursor-pointer shrink-0"
                  >
                    {useOtpLogin ? 'Use password instead' : 'Use one-time verification code instead'}
                  </button>
                </div>
              )}

              {!useOtpLogin ? (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setErrorMessage(null);
                        setSuccessMessage(null);
                        setResetIdentifier(username.trim());
                        setResetCodeSent(false);
                        setMode('reset');
                      }}
                      className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:text-indigo-600 dark:hover:text-indigo-200 transition cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Account password"
                      required
                      className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition pl-9 pr-10"
                    />
                    <Key className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSendOtpLoginCode}
                    className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {otpLoginSent
                        ? 'Resend One-Time Verification Code'
                        : `Send Code to ${loginEmailStatus?.maskedEmail || 'Email'}`}
                    </span>
                  </button>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                      One-Time Verification Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={otpLoginCode}
                      onChange={(e) => setOtpLoginCode(e.target.value)}
                      placeholder="Enter 6-digit code from email"
                      required
                      className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs font-mono tracking-widest outline-none transition"
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-2xl backdrop-blur-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>
                {isSubmitting
                  ? 'Authenticating...'
                  : useOtpLogin
                    ? 'Verify Code & Log In'
                    : 'Log In'}
              </span>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                sounds.playClick();
                setErrorMessage(null);
                setSuccessMessage(null);
                setQrScannerError(null);
                setQrScannerOpen((prev) => !prev);
              }}
              className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-slate-800 dark:text-white font-bold text-xs shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <QrCode className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
              <span>{qrScannerOpen ? 'Close QR Scanner' : 'Scan QR Code to Log In'}</span>
            </button>

            {qrScannerOpen && (
              <div className="p-4 rounded-2xl backdrop-blur-2xl bg-white/60 dark:bg-slate-900/55 border border-white/85 dark:border-white/20 shadow-lg space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
                    <Camera className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
                    <span>Scan Device Login QR Code</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setQrScannerOpen(false);
                    }}
                    className="p-1 rounded-xl backdrop-blur-md bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    aria-label="Close QR scanner"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {qrScannerError && (
                  <div className="p-2.5 rounded-xl backdrop-blur-xl bg-amber-500/15 border border-amber-400/40 text-amber-900 dark:text-amber-200 text-[11px] font-semibold">
                    {qrScannerError}
                  </div>
                )}

                <div className="relative w-full aspect-video rounded-2xl overflow-hidden backdrop-blur-xl bg-slate-950/75 border border-white/70 dark:border-white/20 flex items-center justify-center">
                  <video
                    ref={qrVideoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full h-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-36 h-36 rounded-2xl border-2 border-indigo-400/85 shadow-[0_0_0_9999px_rgba(15,23,42,0.28)]" />
                  </div>
                  <canvas ref={qrCanvasRef} className="hidden" />
                </div>

                <input
                  ref={qrFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleQrImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    qrFileInputRef.current?.click();
                  }}
                  className="w-full py-2 px-3 rounded-xl backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-slate-800 dark:text-slate-100 text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Upload className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                  <span>Upload QR Code Image</span>
                </button>
              </div>
            )}

            {googleButtonBlock}

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                sounds.playClick();
                setErrorMessage(null);
                setSuccessMessage(null);
                setMode('local');
              }}
              className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-slate-800 dark:text-white font-bold text-xs shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <User className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
              <span>Make a Local Account</span>
            </button>

            <div className="flex items-center justify-between text-xs pt-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  setMode('register');
                }}
                className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition cursor-pointer font-semibold"
              >
                Create new account
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  setMode('secure');
                }}
                className="text-indigo-700 dark:text-indigo-300 hover:text-indigo-600 dark:hover:text-indigo-200 transition cursor-pointer font-bold"
              >
                Add password or email
              </button>
            </div>
          </form>
        )}

        {/* Mode: Forgot / Recover Password via Verified Email */}
        {mode === 'reset' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl backdrop-blur-xl bg-indigo-500/10 dark:bg-indigo-500/20 border border-indigo-400/35 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              <span className="font-bold text-slate-900 dark:text-white block mb-1">
                Recover Password via Verified Email
              </span>
              Enter your username or verified email address. We will send a 6-digit recovery code to your verified email so you can set a new password.
            </div>

            {!resetCodeSent ? (
              <form onSubmit={handleSendRecoveryCode} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Username or Verified Email
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={resetIdentifier}
                      onChange={(e) => setResetIdentifier(e.target.value)}
                      placeholder="Username or verified email"
                      required
                      className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition pl-9"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-2xl backdrop-blur-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Sending Recovery Code...' : 'Send 6-Digit Recovery Code'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmResetWithCode} className="space-y-3">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Recovery email: <span className="font-bold text-slate-900 dark:text-white">{resetMaskedEmail}</span>
                </div>

                {!verifiedResetLinkEmail && (
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                      6-Digit Verification Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="Enter 6-digit code"
                      required
                      className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs font-mono tracking-widest outline-none transition"
                    />
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    New Password
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    placeholder="Enter new password (min 4 chars)"
                    required
                    className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    required
                    className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setResetCodeSent(false)}
                    className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/20 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-3 rounded-2xl backdrop-blur-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-lg transition cursor-pointer disabled:opacity-50"
                  >
                    Verify Code & Reset Password
                  </button>
                </div>
              </form>
            )}

            <div className="pt-1 border-t border-white/50 dark:border-white/10 space-y-2">
              <button
                type="button"
                onClick={() => setShowFirebaseLinkReset((prev) => !prev)}
                className="w-full text-center text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
              >
                {showFirebaseLinkReset ? 'Hide Firebase Reset Link Option' : 'Use Firebase Email Link Instead'}
              </button>

              {showFirebaseLinkReset && (
                <form onSubmit={handleFirebasePasswordReset} className="flex gap-2">
                  <input
                    type="email"
                    value={firebaseResetEmail}
                    onChange={(e) => setFirebaseResetEmail(e.target.value)}
                    placeholder="Firebase account email"
                    required
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 text-slate-900 dark:text-white text-xs outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 border border-white/80 dark:border-white/20 text-slate-800 dark:text-white font-bold text-xs cursor-pointer shrink-0"
                  >
                    Send Link
                  </button>
                </form>
              )}
            </div>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  setMode('login');
                }}
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition cursor-pointer font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Log In</span>
              </button>
            </div>
          </div>
        )}

        {/* Mode: Register */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Choose Username
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    maxLength={MAX_USERNAME_LENGTH}
                    placeholder="Username (2-14 characters)"
                    required
                    className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition pl-9"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Set password (min 4 characters)"
                    required
                    className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition pl-9 pr-10"
                  />
                  <Key className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-2xl backdrop-blur-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Creating account...' : 'Create Account & Password'}</span>
            </button>

            {googleButtonBlock}

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                sounds.playClick();
                setErrorMessage(null);
                setSuccessMessage(null);
                setMode('local');
              }}
              className="w-full py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-slate-800 dark:text-white font-bold text-xs shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <User className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
              <span>Make a Local Account</span>
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setMode('login');
                }}
                className="text-xs text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition cursor-pointer font-semibold"
              >
                Already have an account? Log in
              </button>
            </div>
          </form>
        )}

        {/* Mode: Make a Local Account */}
        {mode === 'local' && (
          <form onSubmit={handleCreateLocalAccount} className="space-y-4">
            <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 text-xs text-slate-700 dark:text-slate-200 leading-relaxed space-y-1.5">
              <div className="font-black text-slate-900 dark:text-white">
                Make a Local Account
              </div>
              <p>
                Everything saves to browser storage on this device only. Your maps cannot publish to the cloud, nobody else can play them, and you cannot get World Records. You can make this account public in Settings later.
              </p>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                Choose Local Username
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={MAX_USERNAME_LENGTH}
                  placeholder="Username (2-14 characters)"
                  required
                  className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-900/60 border border-white/90 dark:border-white/20 focus:border-indigo-500 text-slate-900 dark:text-white placeholder-slate-400 text-xs outline-none transition pl-9"
                />
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl backdrop-blur-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-lg transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Make a Local Account</span>
            </button>

            <div className="flex items-center justify-between text-xs pt-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  setMode('register');
                }}
                className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition cursor-pointer font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Create cloud account instead</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setErrorMessage(null);
                  setSuccessMessage(null);
                  setMode('login');
                }}
                className="text-indigo-700 dark:text-indigo-300 hover:text-indigo-600 dark:hover:text-indigo-200 transition cursor-pointer font-bold"
              >
                Log in
              </button>
            </div>
          </form>
        )}
        </>
        )}
      </div>
    </FullScreenGlassShell>
  );
};

