import { Box, Flex } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconBooks,
  IconCalendar,
  IconChartBar,
  IconDownload,
  IconReload,
} from '@tabler/icons-react';
import { JSX, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { RoutePath } from '../../routes';
import { ColorSchemeToggle } from '../color-scheme-toggle/color-scheme-toggle';
import { Logo } from '../logo/logo';
import { DownloadPluginModal } from './download-plugin';
import { UploadForm } from './upload-form';

import style from './navbar.module.css';

export function Navbar({ onNavigate }: { onNavigate?: () => void }): JSX.Element {
  const { pathname } = useLocation();
  const [downloadOpened, { close: closeDownload, open: openDownload }] = useDisclosure(false);

  const tabs = [
    { link: RoutePath.BOOKS, label: 'Books', icon: IconBooks },
    { link: RoutePath.CALENDAR, label: 'Calendar', icon: IconCalendar },
    { link: RoutePath.STATS, label: 'Reading stats', icon: IconChartBar },
    { link: RoutePath.SYNCS, label: 'Progress syncs', icon: IconReload },
    { onClick: openDownload, label: 'KOReader Plugin', icon: IconDownload },
  ];

  const [active, setActive] = useState(
    () => tabs.find((item) => item.link === pathname)?.link ?? RoutePath.HOME
  );

  const onClick = (link: RoutePath) => {
    setActive(link);
    onNavigate?.();
  };

  const links = tabs.map((item) =>
    item.link ? (
      <NavLink
        className={style.Link}
        data-active={item.link === active || undefined}
        to={item.link}
        key={item.label}
        onClick={() => onClick(item.link)}
      >
        <item.icon className={style.LinkIcon} stroke={1.5} />
        <span>{item.label}</span>
      </NavLink>
    ) : (
      <a className={style.Link} key={item.label} onClick={() => item.onClick()}>
        <item.icon className={style.LinkIcon} stroke={1.5} />
        <span>{item.label}</span>
      </a>
    )
  );

  return (
    <Box className={style.Navbar} component="nav">
      <Logo
        onClick={() => {
          setActive(RoutePath.HOME);
          onNavigate?.();
        }}
        className={style.Logo}
      />
      <div>{links}</div>
      <div className={style.Footer}>
        <Flex gap="xs">
          <UploadForm />
          <ColorSchemeToggle />
        </Flex>
      </div>
      <DownloadPluginModal opened={downloadOpened} onClose={closeDownload} />
    </Box>
  );
}
