import { BelongsTo, Column, DataType, Default, ForeignKey, Model, Table, Unique } from 'sequelize-typescript';
import { FamilyMemberModel } from './family-member.model';
import { UserModel } from './user.model';

@Table({ tableName: 'caregiver_invites', underscored: true })
export class CaregiverInviteModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @ForeignKey(() => FamilyMemberModel)
  @Column({ type: DataType.UUID, allowNull: false })
  declare familyMemberId: string;

  @BelongsTo(() => FamilyMemberModel)
  declare familyMember?: FamilyMemberModel;

  @ForeignKey(() => UserModel)
  @Column({ type: DataType.UUID, allowNull: false })
  declare ownerUserId: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  declare caregiverEmail: string;

  @ForeignKey(() => UserModel)
  @Column({ type: DataType.UUID, allowNull: true })
  declare caregiverUserId: string | null;

  @Unique
  @Column({ type: DataType.STRING(128), allowNull: false })
  declare tokenHash: string;

  @Default('pending')
  @Column({ type: DataType.ENUM('pending', 'accepted', 'revoked'), allowNull: false })
  declare status: 'pending' | 'accepted' | 'revoked';

  @Column({ type: DataType.DATE, allowNull: false })
  declare expiresAt: Date;
}
