import { BlockList } from 'node:net';

const LOCAL = new BlockList();

LOCAL.addSubnet('10.0.0.0', 8);
LOCAL.addSubnet('172.16.0.0', 12);
LOCAL.addSubnet('192.168.0.0', 16);
LOCAL.addSubnet('127.0.0.0', 8);
LOCAL.addSubnet('169.254.0.0', 16);
LOCAL.addSubnet('fc00::', 7, 'ipv6');
LOCAL.addSubnet('fe80::', 10, 'ipv6');

LOCAL.addAddress('::1', 'ipv6');

const UNSUPPORTED = new BlockList();

UNSUPPORTED.addSubnet('0.0.0.0', 8);
UNSUPPORTED.addSubnet('224.0.0.0', 3);

UNSUPPORTED.addAddress('::', 'ipv6');

UNSUPPORTED.addSubnet('ff00::', 8, 'ipv6');

export { LOCAL, UNSUPPORTED };
