import { use, useState, type RefObject } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { trackUiClick } from '../../tracking/tracert';
import RiFileMusicLine from 'open-design-ui/icons/file-music-line';
import { LazyBoundary } from '../common/RouteBoundary';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import RiFileZipLine from 'open-design-ui/icons/file-zip-line';
import RiFolderAddLine from 'open-design-ui/icons/folder-add-line';
import RiStackLine from 'open-design-ui/icons/stack-line';
import { PortalContainer } from '../../productRoot';
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from 'open-design-ui/dropdown';
import RiAddLine from 'open-design-ui/icons/add-line';
import RiAttachment2 from 'open-design-ui/icons/attachment-2';
import RiFolderUploadLine from 'open-design-ui/icons/folder-upload-line';
import { IconButton } from 'open-design-ui/icon-button';
import { useI18n } from '../../store/useI18n';

const FileTranscription = lazyWithRetry(() => import('./FileTranscription'), { allowReload: false });

type FileInput = RefObject<HTMLInputElement | null>;

export function HomeImportMenu({
  busy, filesInputRef, zipInputRef, attachFilesInputRef, attachFolderInputRef, onInsert,
}: {
  busy: boolean;
  filesInputRef: FileInput;
  zipInputRef: FileInput;
  attachFilesInputRef: FileInput;
  attachFolderInputRef: FileInput;
  onInsert: (text: string) => void;
}) {
  const t = useI18n();
  const openModal = useAppStore(s => s.openModal);
  const [transcribing, setTranscribing] = useState(false);
  const close = () => setTranscribing(false);

  return <>
    <Dropdown
      onOpenChange={(open) => {
        if (open) trackUiClick('home_composer', 'open_import_menu');
      }}
    >
      <DropdownTrigger
        render={
          <IconButton
            type="button"
            variant="ghost"
            size="sm"
            className="rounded-full"
            disabled={busy}
            title={t.home.importLocalTitle}
            aria-label={t.home.importLocalTitle}
            data-testid="home-import-menu"
            icon={<RiAddLine size={20} aria-hidden="true" />}
          />
        }
      />
      <DropdownContent container={use(PortalContainer)} placement="bottom-start" positionerClassName="otv-od-positioner">
        <DropdownItem
          data-testid="home-attach-files"
          onClick={() => {
            trackUiClick('home_composer', 'attach_files', { trigger: 'composer_menu' });
            attachFilesInputRef.current?.click();
          }}
        >
          <RiAttachment2 size={15} aria-hidden="true" />
          {t.home.attachFilesMenuItem}
        </DropdownItem>
        <DropdownItem
          data-testid="home-attach-folder"
          onClick={() => {
            trackUiClick('home_composer', 'attach_folder', { trigger: 'composer_menu' });
            attachFolderInputRef.current?.click();
          }}
        >
          <RiFolderUploadLine size={15} aria-hidden="true" />
          {t.home.attachFolderMenuItem}
        </DropdownItem>
        <DropdownItem data-testid="home-transcribe" onClick={() => setTranscribing(true)}>
          <RiFileMusicLine size={15} aria-hidden="true" />
          {t.fileTranscription.title}
        </DropdownItem>
        <DropdownItem
          data-testid="home-import-files"
          onClick={() => {
            trackUiClick('home_composer', 'import_files_to_canvas', {
              trigger: 'composer_menu',
            });
            filesInputRef.current?.click();
          }}
        >
          <RiStackLine size={15} aria-hidden="true" />
          {t.home.importFilesMenuItem}
        </DropdownItem>
        <DropdownItem
          data-testid="link-folder-btn"
          onClick={() => {
            trackUiClick('home_composer', 'link_folder');
            openModal('link-folder');
          }}
        >
          <RiFolderAddLine size={15} aria-hidden="true" />
          {t.home.linkFolder}
        </DropdownItem>
        <DropdownItem
          data-testid="home-import-zip"
          onClick={() => {
            trackUiClick('home_composer', 'import_zip');
            zipInputRef.current?.click();
          }}
        >
          <RiFileZipLine size={15} aria-hidden="true" />
          {t.home.importZip}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
    {transcribing && <LazyBoundary variant="modal" onClose={close}>
      <FileTranscription onClose={close} onInsert={text => { onInsert(text); close(); }} />
    </LazyBoundary>}
  </>;
}
