import { darkDecorator } from "@pochimail/ui/components/story-utils";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type * as React from "react";
import { ObjectIcon } from "./object-icon";
import {
  Bundle,
  Envelope,
  Folder,
  Ledger,
  Letter,
  Mat,
  Plane,
  Postmark,
  Shadow,
  Tray,
} from "./objects";
import {
  Cabinet,
  Door,
  InkPad,
  Key,
  Lamp,
  Mailbox,
  Pigeonholes,
  Plant,
  Sack,
  Scale,
  StampTool,
} from "./objects-room";
import type { Universe } from "./tones";

const meta = {
  title: "Illustrations/Objects",
  component: ObjectIcon,
  args: { u: "overview" },
} satisfies Meta<typeof ObjectIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

const icon = (u: Universe, object: React.ReactNode): Story => ({
  args: { u, className: "w-30", children: object },
});
const dark = (story: Story): Story => ({ ...story, decorators: [darkDecorator] });

export const EnvelopeIcon = icon(
  "overview",
  <>
    <Shadow x={52} y={64} w={34} h={5} />
    <Envelope x={20} y={30} w={66} h={42} />
  </>,
);
export const EnvelopeIconDark = dark(EnvelopeIcon);
export const LetterIcon = icon("documents", <Letter x={32} y={22} />);
export const LetterIconDark = dark(LetterIcon);
export const BundleIcon = icon("cleanup", <Bundle x={18} y={76} />);
export const BundleIconDark = dark(BundleIcon);
export const PigeonholesIcon = icon(
  "cleanup",
  <Pigeonholes x={14} y={80} cols={3} rows={2} cell={26} />,
);
export const PigeonholesIconDark = dark(PigeonholesIcon);
export const SackIcon = icon("cleanup", <Sack x={26} y={80} s={0.85} />);
export const SackIconDark = dark(SackIcon);
export const MailboxIcon = icon("setup", <Mailbox x={28} y={84} s={0.62} />);
export const MailboxIconDark = dark(MailboxIcon);
export const FolderIcon = icon("documents", <Folder x={18} y={78} w={70} h={50} />);
export const FolderIconDark = dark(FolderIcon);
export const CabinetIcon = icon("documents", <Cabinet x={30} y={84} w={48} h={76} />);
export const CabinetIconDark = dark(CabinetIcon);
export const StampToolIcon = icon("activity", <StampTool x={30} y={76} />);
export const StampToolIconDark = dark(StampToolIcon);
export const InkPadIcon = icon("activity", <InkPad x={16} y={70} />);
export const InkPadIconDark = dark(InkPadIcon);
export const LedgerIcon = icon("activity", <Ledger x={12} y={72} w={86} />);
export const LedgerIconDark = dark(LedgerIcon);
export const PostmarkIcon = icon("activity", <Postmark x={30} y={45} />);
export const PostmarkIconDark = dark(PostmarkIcon);
export const ScaleIcon = icon("settings", <Scale x={20} y={84} />);
export const ScaleIconDark = dark(ScaleIcon);
export const LampIcon = icon("settings", <Lamp x={20} y={86} s={0.65} />);
export const LampIconDark = dark(LampIcon);
export const PlaneIcon = icon("setup", <Plane x={26} y={48} s={1.4} r={-14} />);
export const PlaneIconDark = dark(PlaneIcon);
export const DoorIcon = icon(
  "overview",
  <>
    <Door x={30} y={84} w={52} h={80} />
    <Envelope x={46} y={76} w={30} h={18} r={-6} />
  </>,
);
export const DoorIconDark = dark(DoorIcon);
export const MatIcon = icon("overview", <Mat x={10} y={60} w={80} />);
export const MatIconDark = dark(MatIcon);
export const TrayIcon = icon("overview", <Tray x={10} y={70} w={80} letters={3} />);
export const TrayIconDark = dark(TrayIcon);
export const PlantIcon = icon("overview", <Plant x={36} y={80} />);
export const PlantIconDark = dark(PlantIcon);
export const KeyIcon = icon("setup", <Key x={28} y={45} />);
export const KeyIconDark = dark(KeyIcon);
