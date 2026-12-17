import { darkDecorator } from "@pochimail/ui/components/story-utils";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type * as React from "react";
import { ObjectIcon, type ObjectName } from "./object-icon";
import { Bundle, Letter, Mat, Postmark, Stage } from "./objects";
import { InkPad, Key, Lamp, Plant } from "./objects-room";
import type { Universe } from "./tones";

const meta = {
  title: "Illustrations/Objects",
  component: ObjectIcon,
  args: { name: "tray", className: "w-30" },
} satisfies Meta<typeof ObjectIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

const icon = (name: ObjectName): Story => ({ args: { name } });
const loose = (u: Universe, object: React.ReactNode): Story => ({
  render: () => (
    <Stage u={u} viewBox="0 0 110 90" className="w-30">
      {object}
    </Stage>
  ),
});
const dark = (story: Story): Story => ({ ...story, decorators: [darkDecorator] });

export const EnvelopeIcon = icon("envelope");
export const EnvelopeIconDark = dark(EnvelopeIcon);
export const DoorIcon = icon("door");
export const DoorIconDark = dark(DoorIcon);
export const TrayIcon = icon("trayFull");
export const TrayIconDark = dark(TrayIcon);
export const EmptyTrayIcon = icon("tray");
export const EmptyTrayIconDark = dark(EmptyTrayIcon);
export const PigeonholesIcon = icon("pigeonholes");
export const PigeonholesIconDark = dark(PigeonholesIcon);
export const SackIcon = icon("sack");
export const SackIconDark = dark(SackIcon);
export const FolderIcon = icon("folder");
export const FolderIconDark = dark(FolderIcon);
export const CabinetIcon = icon("cabinet");
export const CabinetIconDark = dark(CabinetIcon);
export const LedgerIcon = icon("ledger");
export const LedgerIconDark = dark(LedgerIcon);
export const StampToolIcon = icon("stamp");
export const StampToolIconDark = dark(StampToolIcon);
export const MailboxIcon = icon("mailbox");
export const MailboxIconDark = dark(MailboxIcon);
export const PlaneIcon = icon("plane");
export const PlaneIconDark = dark(PlaneIcon);
export const ScaleIcon = icon("scale");
export const ScaleIconDark = dark(ScaleIcon);
export const LetterIcon = loose("documents", <Letter x={32} y={22} />);
export const LetterIconDark = dark(LetterIcon);
export const BundleIcon = loose("cleanup", <Bundle x={18} y={76} />);
export const BundleIconDark = dark(BundleIcon);
export const InkPadIcon = loose("activity", <InkPad x={16} y={70} />);
export const InkPadIconDark = dark(InkPadIcon);
export const PostmarkIcon = loose("activity", <Postmark x={30} y={45} />);
export const PostmarkIconDark = dark(PostmarkIcon);
export const LampIcon = loose("settings", <Lamp x={20} y={86} s={0.65} />);
export const LampIconDark = dark(LampIcon);
export const MatIcon = loose("overview", <Mat x={10} y={60} w={80} />);
export const MatIconDark = dark(MatIcon);
export const PlantIcon = loose("overview", <Plant x={36} y={80} />);
export const PlantIconDark = dark(PlantIcon);
export const KeyIcon = loose("setup", <Key x={28} y={45} />);
export const KeyIconDark = dark(KeyIcon);
