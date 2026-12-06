import spawn from 'cross-spawn-cb';
import resolveBin from 'resolve-bin-sync';

export default function tsc(args: string[], callback: (err?: Error) => void): void {
  spawn(process.execPath, [resolveBin('typescript', 'tsc'), ...args], { encoding: 'utf8' }, (err, res) => {
    if (err) return callback(new Error(`tsc ${args.join(' ')} failed\n${(err as { stdout?: string }).stdout || ''}${(err as { stderr?: string }).stderr || ''}`));
    callback(res ? undefined : new Error('tsc produced no result'));
  });
}
