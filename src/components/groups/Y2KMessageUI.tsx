"use client";

import React, { createContext, useContext, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ErrorBadge,
  MessageActions,
  MessageAlsoSentInChannelIndicator,
  MessageBlocked,
  MessageBounceModal,
  MessageBouncePrompt,
  MessageBubbleContent,
  MessageDeletedBubble,
  MessageEditedIndicator,
  MessageProvider,
  MessageReactions,
  MessageRepliesCountButton,
  MessageStatus,
  MessageTimestamp,
  MessageTranslationIndicator,
  PinIndicator,
  ReminderNotification,
  countEmojis,
  isDateSeparatorMessage,
  isMessageBlocked,
  isMessageBounced,
  isMessageDeleted,
  isMessageEdited,
  isMessageErrorRetryable,
  messageHasAttachments,
  messageHasGiphyAttachment,
  messageHasQuotedMessage,
  messageHasReactions,
  messageHasSingleAttachment,
  messageTextHasEmojisOnly,
  useComponentContext,
  useMessageContext,
  useMessageReminder,
  useThreadContext,
  useTranslationContext,
  defaultMessageActionSet,
  type MessageActionSetItem,
  type DateSeparatorProps,
} from "stream-chat-react";
import type { MessageUIComponentProps } from "stream-chat-react";
import { useTheme } from "@/components/providers/ThemeProvider";

const ACTION_ITEM_VARIANTS = {
  hidden: { opacity: 0, x: 8, scale: 0.97 },
  shown: { opacity: 1, x: 0, scale: 1 },
};

const STAGGERED_MESSAGE_ACTION_SET: MessageActionSetItem[] = defaultMessageActionSet.map((action) => {
  if (action.placement === "dropdown") return action;
  if (action.placement === "quick") {
    const Action = action.Component;
    return {
      ...action,
      Component: function StaggeredQuickAction() {
        return <motion.span className="y2k-message-action-item" variants={ACTION_ITEM_VARIANTS}><Action /></motion.span>;
      },
    };
  }
  const Toggle = action.Component;
  const StaggeredToggle = React.forwardRef<HTMLButtonElement, React.ComponentPropsWithRef<"button">>(function StaggeredToggle(props, ref) {
    return <motion.span className="y2k-message-action-item" variants={ACTION_ITEM_VARIANTS}><Toggle {...props} ref={ref} /></motion.span>;
  });
  return { ...action, Component: StaggeredToggle };
});

export interface Y2KChatMeta {
  ownerIds: Set<string>;
  currentUserId: string;
}

export const Y2KChatMetaContext = createContext<Y2KChatMeta>({
  ownerIds: new Set(),
  currentUserId: "",
});

const AVATAR_BG_PALETTE = [
  "#24C9BE", // teal (luna_plays)
  "#FF2A9D", // hot pink (pixelKnight)
  "#7CE04A", // lime green (mocha_bear)
  "#FF6F91", // coral pink (star_gazer)
  "#B68CFF", // pastel lavender
  "#FFEB3B", // theme yellow
  "#55B6FF", // bright sky blue
];

const USERNAME_COLORS_LIGHT = [
  "#5E38D6", // indigo-purple
  "#C81978", // bold magenta
  "#157B53", // emerald green
  "#2A5BC4", // periwinkle blue
  "#A84A00", // warm amber
  "#7C229E", // violet
];

const USERNAME_COLORS_DARK = [
  "#B79CFF", // bright lavender
  "#FF70C0", // neon pink
  "#5EEAD4", // cyber mint
  "#7DD3FC", // sky cyan
  "#FBBF24", // warm gold
  "#F0ABFC", // pastel orchid
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function CutePixelFace({ variant }: { variant: number }) {
  switch (variant % 6) {
    case 0:
      // Classic cozy pixel smile (teal cube style)
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <rect x="8.5" y="13" width="4.2" height="5.2" rx="1" fill="#111111" />
          <rect x="23.3" y="13" width="4.2" height="5.2" rx="1" fill="#111111" />
          <circle cx="9.8" cy="14.4" r="1" fill="#FFFFFF" />
          <circle cx="24.6" cy="14.4" r="1" fill="#FFFFFF" />
          <path
            d="M13 22.5C14.5 25.5 21.5 25.5 23 22.5"
            fill="none"
            stroke="#111111"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <ellipse cx="7.5" cy="21" rx="2.6" ry="1.5" fill="#FFFFFF" opacity="0.4" />
          <ellipse cx="28.5" cy="21" rx="2.6" ry="1.5" fill="#FFFFFF" opacity="0.4" />
        </svg>
      );
    case 1:
      // Happy dot-eye smile with blush (pink cube style)
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <circle cx="11" cy="15.5" r="2.4" fill="#111111" />
          <circle cx="25" cy="15.5" r="2.4" fill="#111111" />
          <circle cx="10.2" cy="14.6" r="0.85" fill="#FFFFFF" />
          <circle cx="24.2" cy="14.6" r="0.85" fill="#FFFFFF" />
          <ellipse cx="7.2" cy="20.5" rx="2.8" ry="1.6" fill="#FFDD44" opacity="0.65" />
          <ellipse cx="28.8" cy="20.5" rx="2.8" ry="1.6" fill="#FFDD44" opacity="0.65" />
          <path
            d="M14.5 22C15.8 24.4 20.2 24.4 21.5 22"
            fill="none"
            stroke="#111111"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case 2:
      // Sweet cat mouth •ω• (lime cube style)
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <circle cx="11" cy="15" r="2.3" fill="#111111" />
          <circle cx="25" cy="15" r="2.3" fill="#111111" />
          <path
            d="M12.5 21.5C13.5 24 16.5 24 18 21.2C19.5 24 22.5 24 23.5 21.5"
            fill="none"
            stroke="#111111"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse cx="7" cy="20" rx="2.5" ry="1.4" fill="#FF6B9E" opacity="0.55" />
          <ellipse cx="29" cy="20" rx="2.5" ry="1.4" fill="#FF6B9E" opacity="0.55" />
        </svg>
      );
    case 3:
      // Cute surprised o_o (coral cube style like star_gazer)
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <circle cx="10.8" cy="14.8" r="2.7" fill="#FFFFFF" stroke="#111111" strokeWidth="1.9" />
          <circle cx="25.2" cy="14.8" r="2.7" fill="#FFFFFF" stroke="#111111" strokeWidth="1.9" />
          <circle cx="10.8" cy="14.8" r="1.2" fill="#111111" />
          <circle cx="25.2" cy="14.8" r="1.2" fill="#111111" />
          <ellipse cx="18" cy="23.5" rx="2.8" ry="3.2" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
          <circle cx="6.8" cy="21" r="1.6" fill="#FF2A9D" opacity="0.5" />
          <circle cx="29.2" cy="21" r="1.6" fill="#FF2A9D" opacity="0.5" />
        </svg>
      );
    case 4:
      // Playful wink ^_-
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <circle cx="11" cy="15.5" r="2.3" fill="#111111" />
          <circle cx="10.2" cy="14.7" r="0.8" fill="#FFFFFF" />
          <path
            d="M22 15.5C23.4 13.4 26.6 13.4 28 15.5"
            fill="none"
            stroke="#111111"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M14 22.2C15.5 24.8 20.5 24.8 22 22.2"
            fill="none"
            stroke="#111111"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <ellipse cx="7.4" cy="20.6" rx="2.5" ry="1.4" fill="#FFFFFF" opacity="0.5" />
          <ellipse cx="28.6" cy="20.6" rx="2.5" ry="1.4" fill="#FFFFFF" opacity="0.5" />
        </svg>
      );
    default:
      // Sparkly anime eyes ✦‿✦
      return (
        <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
          <path
            d="M11 10.5L12.2 13.8L15.5 15L12.2 16.2L11 19.5L9.8 16.2L6.5 15L9.8 13.8Z"
            fill="#111111"
          />
          <path
            d="M25 10.5L26.2 13.8L29.5 15L26.2 16.2L25 19.5L23.8 16.2L20.5 15L23.8 13.8Z"
            fill="#111111"
          />
          <circle cx="11" cy="15" r="0.9" fill="#FFFFFF" />
          <circle cx="25" cy="15" r="0.9" fill="#FFFFFF" />
          <path
            d="M14 23C15.8 25.4 20.2 25.4 22 23"
            fill="none"
            stroke="#111111"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export function Y2KAvatarBox({
  userId,
  name,
  image,
  size = "md",
  isOnline,
  onClick,
  onMouseOver,
}: {
  userId: string;
  name: string;
  image?: string;
  size?: "sm" | "md";
  isOnline?: boolean;
  onClick?: (event: React.BaseSyntheticEvent) => void;
  onMouseOver?: (event: React.BaseSyntheticEvent) => void;
}) {
  const hash = hashString(userId || name || "anon");
  const bg = AVATAR_BG_PALETTE[hash % AVATAR_BG_PALETTE.length];
  const dimClass =
    size === "sm"
      ? "h-[30px] w-[30px] rounded-[7px] border-2 shadow-[2px_2px_0_#000000]"
      : "h-9 w-9 rounded-[9px] border-2 shadow-[2px_2px_0_#000000]";

  return (
    <div
      className={`relative shrink-0 border-black select-none ${dimClass} ${
        onClick ? "cursor-pointer" : ""
      }`}
      style={{ backgroundColor: bg }}
      title={name}
      onClick={onClick}
      onMouseOver={onMouseOver}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={name}
          className="h-full w-full rounded-[6px] object-cover"
        />
      ) : (
        <CutePixelFace variant={hash} />
      )}
      {typeof isOnline === "boolean" && (
        <span
          className={`absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-[3px] border-[1.5px] border-black ${
            isOnline ? "bg-[#7CE04A]" : "bg-neutral-300"
          }`}
          title={isOnline ? "Online" : "Offline"}
        />
      )}
    </div>
  );
}

function Y2KMiniBadge({
  kind,
}: {
  kind: "crown" | "heart" | "star" | "cam" | "leaf" | "bolt";
}) {
  if (kind === "crown") {
    return (
      <span
        className="inline-flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-black bg-[#FFEB3B] shadow-[1px_1px_0_#000]"
        title="Circle Owner"
      >
        <svg viewBox="0 0 16 16" className="h-2 w-2" aria-hidden="true">
          <path
            d="M2 12L3 5L6.5 8L8 4L9.5 8L13 5L14 12Z"
            fill="#000000"
          />
        </svg>
      </span>
    );
  }
  if (kind === "heart") {
    return (
      <span
        className="inline-flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-black bg-[#FF2A9D] shadow-[1px_1px_0_#000]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" className="h-2 w-2" fill="#FFFFFF">
          <path d="M8 13.4C7.7 13.4 2.5 9.9 2.5 5.9C2.5 4.1 3.9 2.7 5.6 2.7C6.7 2.7 7.6 3.3 8 4.1C8.4 3.3 9.3 2.7 10.4 2.7C12.1 2.7 13.5 4.1 13.5 5.9C13.5 9.9 8.3 13.4 8 13.4Z" />
        </svg>
      </span>
    );
  }
  if (kind === "star") {
    return (
      <span
        className="inline-flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-black bg-[#7C4DFF] shadow-[1px_1px_0_#000]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" className="h-2 w-2" fill="#FFFFFF">
          <path d="M8 1.5L9.8 5.7L14.3 6.2L11 9.2L11.9 13.7L8 11.4L4.1 13.7L5 9.2L1.7 6.2L6.2 5.7Z" />
        </svg>
      </span>
    );
  }
  if (kind === "cam") {
    return (
      <span
        className="inline-flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-black bg-[#FF3B5C] shadow-[1px_1px_0_#000]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" className="h-2 w-2" fill="#FFFFFF">
          <rect x="2" y="4.5" width="8.2" height="7" rx="1.4" />
          <path d="M10.5 7L14 4.8V11.2L10.5 9Z" />
        </svg>
      </span>
    );
  }
  if (kind === "leaf") {
    return (
      <span
        className="inline-flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-black bg-[#4BD34F] shadow-[1px_1px_0_#000]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" className="h-2 w-2" fill="#FFFFFF">
          <path d="M3 13C3 7 7 3 13 3C13 9 9 13 3 13Z" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-black bg-[#2196F3] shadow-[1px_1px_0_#000]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 16 16" className="h-2 w-2" fill="#FFFFFF">
        <path d="M9.5 1.5L3.5 9H8L6.5 14.5L12.5 7H8Z" />
      </svg>
    </span>
  );
}

const BADGE_CYCLE: Array<"heart" | "star" | "cam" | "leaf" | "bolt"> = [
  "cam",
  "star",
  "heart",
  "leaf",
  "bolt",
];

function Y2KMessageUIInner(props: MessageUIComponentProps) {
  const shouldReduceMotion = useReducedMotion();
  const messageContext = useMessageContext();
  const {
    highlighted,
    isMessageAIGenerated,
    isMyMessage,
    message,
    onUserClick,
    onUserHover,
  } = { ...messageContext, ...props };

  const threadInstance = useThreadContext();
  const { t } = useTranslationContext();
  const { ownerIds, currentUserId } = useContext(Y2KChatMetaContext);
  const { theme } = useTheme();
  const [isBounceDialogOpen, setIsBounceDialogOpen] = useState(false);
  const [actionsVisible, setActionsVisible] = useState(false);
  const reminder = useMessageReminder(message.id);

  const {
    MessageActions: MessageActionsComp = MessageActions,
    MessageAlsoSentInChannelIndicator: AlsoSentComp = MessageAlsoSentInChannelIndicator,
    MessageBlocked: MessageBlockedComp = MessageBlocked,
    MessageBouncePrompt: MessageBouncePromptComp = MessageBouncePrompt,
    MessageBubbleContent: MessageBubbleContentComp = MessageBubbleContent,
    MessageDeleted,
    MessageDeletedBubble: MessageDeletedBubbleComp = MessageDeletedBubble,
    MessageEditedIndicator: MessageEditedIndicatorComp = MessageEditedIndicator,
    MessageReactions: MessageReactionsComp = MessageReactions,
    MessageRepliesCountButton: MessageRepliesCountButtonComp = MessageRepliesCountButton,
    MessageStatus: MessageStatusComp = MessageStatus,
    MessageTimestamp: MessageTimestampComp = MessageTimestamp,
    MessageTranslationIndicator: MessageTranslationIndicatorComp = MessageTranslationIndicator,
    PinIndicator: PinIndicatorComp = PinIndicator,
    ReminderNotification: ReminderNotificationComp = ReminderNotification,
  } = useComponentContext();

  const isAIGenerated = isMessageAIGenerated?.(message);
  const isDeleted = isMessageDeleted(message);
  if (isDateSeparatorMessage(message)) return null;
  if (MessageDeleted && isDeleted) return <MessageDeleted message={message} />;
  if (isMessageBlocked(message)) return <MessageBlockedComp />;

  const isMe = isMyMessage();
  const hasAttachment = !isDeleted && messageHasAttachments(message);
  const hasPoll = !isDeleted && Boolean(message.poll_id);
  const hasSingleAttachment = !isDeleted && !hasPoll && messageHasSingleAttachment(message);
  const hasGiphyAttachment = !isDeleted && messageHasGiphyAttachment(message);
  const hasReactions = !isDeleted && messageHasReactions(message);
  const hasQuotedMessage = !isDeleted && messageHasQuotedMessage(message);
  const textHasEmojisOnly = !isDeleted && messageTextHasEmojisOnly(message);
  const allowRetry = isMessageErrorRetryable(message);
  const isBounced = isMessageBounced(message);
  const isEdited = isMessageEdited(message) && !isAIGenerated;
  const showReplyCountButton = !threadInstance && Boolean(message.reply_count);

  const userId = message.user?.id ?? "unknown";
  const displayName =
    message.user?.name || message.user?.id || "anon";
  const userHash = hashString(userId);
  const palette =
    theme === "dark" ? USERNAME_COLORS_DARK : USERNAME_COLORS_LIGHT;
  const usernameColor = palette[userHash % palette.length];
  const isOwner = ownerIds.has(userId);
  const isCurrentUser = isMe || userId === currentUserId;
  const primaryBadge = BADGE_CYCLE[userHash % BADGE_CYCLE.length];
  const showSecondBadge = isOwner || userHash % 3 === 1;

  // Deterministic fallback tint; CSS :nth-child alternates pink/lavender down the stream
  const bubbleColorClass =
    hashString(message.id) % 2 === 1
      ? "y2k-bubble--lavender"
      : "y2k-bubble--pink";

  const rootClassName = [
    "str-chat__message",
    "y2k-message-row",
    `str-chat__message--${message.type}`,
    `str-chat__message--${message.status}`,
    hasAttachment ? "str-chat__message--has-attachment" : "",
    hasGiphyAttachment ? "str-chat__message--has-giphy-attachment" : "",
    !message.text ? "str-chat__message--has-no-text" : "",
    hasPoll ? "str-chat__message--has-poll" : "",
    hasQuotedMessage ? "str-chat__message--has-quoted-message" : "",
    hasSingleAttachment ? "str-chat__message--has-single-attachment" : "",
    message.text ? "str-chat__message--has-text" : "",
    highlighted ? "str-chat__message--highlighted" : "",
    textHasEmojisOnly ? "str-chat__message--is-emoji-only" : "",
    textHasEmojisOnly
      ? `str-chat__message--is-emoji-only-count-${countEmojis(message.text)}`
      : "",
    isMe ? "str-chat__message--me" : "str-chat__message--other",
    message.pinned ? "str-chat__message--pinned" : "",
    message.user ? "str-chat__message--with-avatar" : "",
    hasReactions ? "str-chat__message--with-reactions" : "",
    message?.status === "failed" && message?.error?.status !== 403
      ? "str-chat__message-send-can-be-retried"
      : "",
    showReplyCountButton ? "str-chat__message-with-thread-link" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const handleClick = isBounced
    ? () => setIsBounceDialogOpen(true)
    : undefined;
  const isInteractive = Boolean(handleClick);
  const messageInnerAriaLabel = isInteractive
    ? t("message.ui.reviewBouncedMessage.ariaLabel", "Review bounced message")
    : undefined;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!handleClick || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    handleClick();
  };

  // System messages render as centered Y2K system pills
  if (message.type === "system") {
    return (
      <div className="my-1 flex justify-center">
        <span className="y2k-mono inline-flex items-center gap-1.5 rounded-[8px] border-2 border-black bg-[#FFFBEB] px-3 py-1 text-[11px] font-bold text-black shadow-[2px_2px_0_#000000] dark:border-[#555988] dark:bg-[#1C1F35] dark:text-[#F5F5FF]">
          {message.text}
        </span>
      </div>
    );
  }

  return (
    <>
      {isBounceDialogOpen && (
        <MessageBounceModal
          MessageBouncePrompt={MessageBouncePromptComp}
          onClose={() => setIsBounceDialogOpen(false)}
          open={isBounceDialogOpen}
        />
      )}

      <motion.div
        className={rootClassName}
        onHoverStart={() => setActionsVisible(true)}
        onHoverEnd={() => setActionsVisible(false)}
        onTapStart={() => setActionsVisible(true)}
        onFocusCapture={() => setActionsVisible(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActionsVisible(false);
        }}
      >
        {message.pinned && <PinIndicatorComp message={message} />}
        {message.show_in_channel && <AlsoSentComp />}
        {Boolean(reminder) && reminder && (
          <ReminderNotificationComp reminder={reminder} />
        )}
        <MessageTranslationIndicatorComp message={message} />

        <div className="flex w-full items-start gap-2.5">
          {/* Cute square rounded pixel/anime avatar on left */}
          <div className="pt-0.5">
            <Y2KAvatarBox
              userId={userId}
              name={displayName}
              image={message.user?.image}
              onClick={message.user ? onUserClick : undefined}
              onMouseOver={message.user ? onUserHover : undefined}
            />
          </div>

          {/* Speech bubble with left-pointing tail + actions + reactions */}
          <div
            aria-label={messageInnerAriaLabel}
            className={`str-chat__message-inner y2k-message-inner min-w-0 flex-1 ${
              allowRetry || isBounced ? "str-chat__message-inner--error" : ""
            }`}
            data-testid="message-inner"
            onClick={handleClick}
            onKeyDown={isInteractive ? handleKeyDown : undefined}
            role={isInteractive ? "button" : undefined}
            tabIndex={isInteractive ? 0 : undefined}
          >
            {isDeleted ? (
              <MessageDeletedBubbleComp />
            ) : (
              <>
                <div className="y2k-bubble-action-anchor">
                  <motion.div
                    className="y2k-message-actions-motion"
                    initial={false}
                    animate={actionsVisible ? "shown" : "hidden"}
                    variants={{
                      shown: { opacity: 1, transition: { duration: shouldReduceMotion ? 0 : 0.1, ease: "easeOut", staggerChildren: shouldReduceMotion ? 0 : 0.035, delayChildren: shouldReduceMotion ? 0 : 0.01 } },
                      hidden: { opacity: 0, transition: { duration: shouldReduceMotion ? 0 : 0.08, ease: "easeIn", staggerChildren: 0.015, staggerDirection: -1 } },
                    }}
                    style={{ pointerEvents: actionsVisible ? "auto" : "none" }}
                  >
                    <MessageActionsComp messageActionSet={STAGGERED_MESSAGE_ACTION_SET} />
                  </motion.div>
                  <div className={`str-chat__message-bubble y2k-bubble ${bubbleColorClass}`}>
                  <div className="mb-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <div className="flex min-w-0 items-center gap-1">
                      {isOwner && <Y2KMiniBadge kind="crown" />}
                      <Y2KMiniBadge kind={primaryBadge} />
                      {showSecondBadge && !isOwner && (
                        <Y2KMiniBadge
                          kind={
                            BADGE_CYCLE[(userHash + 2) % BADGE_CYCLE.length]
                          }
                        />
                      )}
                      <span
                        className="y2k-mono truncate text-[12px] font-bold tracking-tight"
                        style={{ color: usernameColor }}
                      >
                        {displayName}
                      </span>
                      {isCurrentUser && (
                        <span className="y2k-mono rounded-[3px] border border-black bg-[#FF1493] px-1 py-[0.5px] text-[8.5px] font-bold leading-tight text-white">
                          YOU
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <MessageStatusComp />
                      <MessageTimestampComp customClass="y2k-mono text-[10px] font-medium text-neutral-500 dark:text-[#A9ACD0]" />
                      {isEdited && <MessageEditedIndicatorComp />}
                    </div>
                  </div>

                  <div className="y2k-bubble-content">
                    <MessageBubbleContentComp />
                  </div>
                  </div>
                </div>

                {showReplyCountButton && (
                  <div className="mt-1">
                    <MessageRepliesCountButtonComp
                      reply_count={message.reply_count}
                      thread_participants={message.thread_participants}
                    />
                  </div>
                )}

                <div className="str-chat__message-reactions-host">
                  {hasReactions && <MessageReactionsComp />}
                </div>

                <div className="str-chat__message-error-indicator">
                  <ErrorBadge />
                </div>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </>
  );
}

export function Y2KMessageUI(props: MessageUIComponentProps) {
  const messageContext = useMessageContext();
  if (!Object.keys(props).length) {
    return <Y2KMessageUIInner />;
  }
  return (
    <MessageProvider value={{ ...messageContext, ...props }}>
      <Y2KMessageUIInner {...props} />
    </MessageProvider>
  );
}

export function Y2KDateSeparator({ date, formatDate }: DateSeparatorProps) {
  const formatted = formatDate
    ? formatDate(date)
    : date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

  return (
    <div className="str-chat__date-separator y2k-date-sep" role="separator">
      <div className="str-chat__date-separator-line" />
      <span className="str-chat__date-separator-date y2k-mono">
        {formatted}
      </span>
      <div className="str-chat__date-separator-line" />
    </div>
  );
}
